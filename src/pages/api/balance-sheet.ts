import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasViewAccess } from '@/lib/auth/authorization'
import { balanceSheetDataStruct } from '@/lib/interface'

async function calculateOutstandingInvoices(invoiceType: 'sale' | 'purchase', asOfDate: Date) {
    const invoices = await prisma.invoice.findMany({
        where: {
            type: invoiceType,
            date: { lte: asOfDate }
        },
        include: {
            payments: {
                where: {
                    is_future: false,
                    date: { lte: asOfDate }
                },
                select: { amount: true }
            },
            contact: { select: { name: true } }
        }
    })

    return invoices.map(invoice => {
        const totalPaid = invoice.payments.reduce((sum, payment) => sum + payment.amount, 0)
        const outstanding = invoice.amount - totalPaid
        return {
            ...invoice,
            outstanding,
            contact_name: invoice.contact?.name || ''
        }
    }).filter(invoice => Math.abs(invoice.outstanding) > 0.01)
}

async function calculateTankInventoryValue(tankId: string, asOfDate: Date) {
    const purchaseTransactions = await prisma.inventoryTransaction.findMany({
        where: {
            tank_id: tankId,
            transaction_type: 'purchase',
            remaining_volume: { gt: 0 },
            created_at: { lte: asOfDate }
        },
        orderBy: { sequence_number: 'asc' }
    })

    let totalValue = 0
    for (const transaction of purchaseTransactions) {
        const remainingVolume = transaction.remaining_volume || transaction.volume
        totalValue += remainingVolume * transaction.unit_cost
    }

    return totalValue
}

async function getAccountBalance(accountId: string, accountType: 'statements' | 'ledgers', asOfDate: Date) {
    let transactions: any[] = []

    if (accountType === 'statements') {
        transactions = await prisma.statement.findMany({
            where: {
                account_id: accountId,
                date: { lte: asOfDate }
            }
        })
    } else {
        transactions = await prisma.ledger.findMany({
            where: {
                account_id: accountId,
                date: { lte: asOfDate }
            }
        })
    }

    return {
        balance: transactions.reduce((sum, transaction) => sum + transaction.amount, 0),
        transactions
    }
}

function calculateHierarchyTotals(accounts: any[], accountMap: Map<string, any>) {
    accounts.forEach(account => {
        if (account.children && account.children.length > 0) {
            calculateHierarchyTotals(account.children, accountMap)

            const childrenTotal = account.children.reduce((sum: number, child: any) => {
                const childAccount = accountMap.get(child.id)
                return sum + (childAccount?.amount || 0)
            }, 0)

            const accountData = accountMap.get(account.id)
            if (accountData) {
                accountData.amount += childrenTotal
            }
        }
    })
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    if (!hasViewAccess('balance-sheet', undefined, req)) {
        return res.status(401).json({ error: 'Unauthorized' })
    }

    try {
        const { end } = req.query

        if (!end) {
            return res.status(400).json({ error: 'End date is required for balance sheet' })
        }

        const asOfDate = new Date(end as string)

        const chartAccounts = await prisma.chartOfAccounts.findMany({
            where: {
                category: { in: ['asset', 'liability', 'equity'] }
            },
            include: {
                parent: true,
                children: true
            }
        })

        const [statementMetadata, ledgerMetadata] = await Promise.all([
            prisma.statementMetadata.findMany(),
            prisma.ledgerMetadata.findMany({ where: { is_employee: false } })
        ])

        const tanks = await prisma.tank.findMany()

        const assetAccounts = chartAccounts.filter(acc => acc.category === 'asset')
        const liabilityAccounts = chartAccounts.filter(acc => acc.category === 'liability')
        const equityAccounts = chartAccounts.filter(acc => acc.category === 'equity')

        const balanceSheetData: balanceSheetDataStruct = {
            assets: {
                total: 0,
                accounts: []
            },
            liabilities: {
                total: 0,
                accounts: []
            },
            equity: {
                total: 0,
                accounts: []
            },
            period: {
                start: asOfDate.getTime(),
                end: asOfDate.getTime()
            }
        }

        const accountMap = new Map<string, any>()

        for (const account of assetAccounts) {
            const accountData = {
                id: account.id,
                code: account.code,
                name: account.name,
                amount: 0,
                transactions: [] as any[],
                parent_id: account.parent_id,
                children: account.children
            }

            if (account.code === '1000') {
                const cashLedgers = ledgerMetadata.filter(meta => meta.is_cash)

                for (const cashAccount of cashLedgers) {
                    const { balance, transactions } = await getAccountBalance(cashAccount.id, 'ledgers', asOfDate)
                    if (Math.abs(balance) > 0.01) {
                        const individualAccount = {
                            id: `cash_${cashAccount.id}`,
                            code: '',
                            name: cashAccount.display_name || 'Cash Account',
                            amount: balance,
                            transactions: transactions.map((t: any) => ({
                                id: t.id,
                                date: t.date,
                                description: t.description,
                                amount: t.amount,
                                source: 'ledger' as const,
                                project_id: t.project_id || undefined,
                                company_id: cashAccount.company_id || undefined
                            })),
                            parent_id: account.id,
                            children: []
                        }
                        accountMap.set(individualAccount.id, individualAccount)
                        balanceSheetData.assets.accounts.push(individualAccount)
                        accountData.amount += balance
                    }
                }

            } else if (account.code === '1100') {
                for (const bankAccount of statementMetadata) {
                    const { balance, transactions } = await getAccountBalance(bankAccount.id, 'statements', asOfDate)
                    if (Math.abs(balance) > 0.01) {
                        const individualAccount = {
                            id: `bank_${bankAccount.id}`,
                            code: '',
                            name: bankAccount.display_name || 'Bank Account',
                            amount: balance,
                            transactions: transactions.map((t: any) => ({
                                id: t.id,
                                date: t.date,
                                description: t.description,
                                amount: t.amount,
                                source: 'statement' as const,
                                project_id: t.project_id || undefined,
                                company_id: bankAccount.company_id || undefined
                            })),
                            parent_id: account.id,
                            children: []
                        }
                        accountMap.set(individualAccount.id, individualAccount)
                        balanceSheetData.assets.accounts.push(individualAccount)
                        accountData.amount += balance
                    }
                }

            } else if (account.code === '1210') {
                const outstandingSales = await calculateOutstandingInvoices('sale', asOfDate)

                for (const invoice of outstandingSales) {
                    if (invoice.outstanding > 0) {
                        accountData.amount += invoice.outstanding

                        const projectAllocations = invoice.project_allocations as any || {}
                        const projectIds = Object.keys(projectAllocations)

                        if (projectIds.length > 0) {
                            for (const projectId of projectIds) {
                                const allocation = projectAllocations[projectId]
                                const proportionalOutstanding = (allocation / invoice.amount) * invoice.outstanding

                                if (proportionalOutstanding > 0.01) {
                                    accountData.transactions.push({
                                        id: `${invoice.id}_${projectId}`,
                                        date: new Date(invoice.date),
                                        description: `Invoice ${invoice.number} - ${invoice.contact_name} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                        amount: proportionalOutstanding,
                                        source: 'invoice' as const,
                                        project_id: projectId,
                                        company_id: invoice.company_id
                                    })
                                }
                            }
                        } else {
                            accountData.transactions.push({
                                id: invoice.id,
                                date: new Date(invoice.date),
                                description: `Invoice ${invoice.number} - ${invoice.contact_name}`,
                                amount: invoice.outstanding,
                                source: 'invoice' as const,
                                project_id: undefined,
                                company_id: invoice.company_id
                            })
                        }
                    }
                }

            } else if (account.code === '1300') {
                for (const tank of tanks) {
                    const inventoryValue = await calculateTankInventoryValue(tank.id, asOfDate)

                    let finalValue = inventoryValue
                    if (inventoryValue === 0 && tank.current_volume > 0) {
                        finalValue = tank.current_volume
                    }

                    if (finalValue > 0) {
                        const tankAccount = {
                            id: `tank_${tank.id}`,
                            code: '',
                            name: `Tank ${tank.number} - ${tank.current_cargo || 'Unknown'}`,
                            amount: finalValue,
                            transactions: [{
                                id: tank.id,
                                date: asOfDate,
                                description: `${tank.current_volume.toLocaleString()} MT @ ${tank.location}`,
                                amount: finalValue,
                                source: 'inventory' as const,
                                project_id: undefined,
                                company_id: tank.company_id || undefined
                            }],
                            parent_id: account.id,
                            children: []
                        }
                        accountMap.set(tankAccount.id, tankAccount)
                        balanceSheetData.assets.accounts.push(tankAccount)
                        accountData.amount += finalValue
                    }
                }

            } else {
                const [statements, ledgers, invoices] = await Promise.all([
                    prisma.statement.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } }
                    }),
                    prisma.ledger.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } }
                    }),
                    prisma.invoice.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } },
                        include: {
                            payments: {
                                where: { is_future: false, date: { lte: asOfDate } },
                                select: { amount: true }
                            },
                            contact: { select: { name: true } }
                        }
                    })
                ])

                for (const statement of statements) {
                    accountData.amount += statement.amount
                    accountData.transactions.push({
                        id: statement.id,
                        date: statement.date,
                        description: statement.description,
                        amount: statement.amount,
                        source: 'statement' as const,
                        project_id: statement.project_id,
                        company_id: undefined
                    })
                }

                for (const ledger of ledgers) {
                    accountData.amount += ledger.amount
                    accountData.transactions.push({
                        id: ledger.id,
                        date: ledger.date,
                        description: ledger.description,
                        amount: ledger.amount,
                        source: 'ledger' as const,
                        project_id: ledger.project_id,
                        company_id: undefined
                    })
                }

                for (const invoice of invoices) {
                    const totalPaid = invoice.payments.reduce((sum, payment) => sum + payment.amount, 0)
                    const outstanding = invoice.amount - totalPaid
                    if (Math.abs(outstanding) > 0.01) {
                        accountData.amount += outstanding

                        const projectAllocations = invoice.project_allocations as any || {}
                        const projectIds = Object.keys(projectAllocations)

                        if (projectIds.length > 0) {
                            for (const projectId of projectIds) {
                                const allocation = projectAllocations[projectId]
                                const proportionalOutstanding = (allocation / invoice.amount) * outstanding

                                if (Math.abs(proportionalOutstanding) > 0.01) {
                                    accountData.transactions.push({
                                        id: `${invoice.id}_${projectId}`,
                                        date: invoice.date,
                                        description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                        amount: proportionalOutstanding,
                                        source: 'invoice' as const,
                                        project_id: projectId,
                                        company_id: invoice.company_id
                                    })
                                }
                            }
                        } else {
                            accountData.transactions.push({
                                id: invoice.id,
                                date: invoice.date,
                                description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''}`,
                                amount: outstanding,
                                source: 'invoice' as const,
                                project_id: undefined,
                                company_id: invoice.company_id
                            })
                        }
                    }
                }
            }

            if (accountData.amount !== 0 || ['1000', '1100', '1200', '1300'].includes(account.code)) {
                accountMap.set(account.id, accountData)
                balanceSheetData.assets.accounts.push(accountData)
            }
        }

        for (const account of liabilityAccounts) {
            const accountData = {
                id: account.id,
                code: account.code,
                name: account.name,
                amount: 0,
                transactions: [] as any[],
                parent_id: account.parent_id,
                children: account.children
            }

            if (account.code === '2010') {
                const outstandingPurchases = await calculateOutstandingInvoices('purchase', asOfDate)

                for (const invoice of outstandingPurchases) {
                    if (invoice.outstanding > 0) {
                        accountData.amount += invoice.outstanding

                        const projectAllocations = invoice.project_allocations as any || {}
                        const projectIds = Object.keys(projectAllocations)

                        if (projectIds.length > 0) {
                            for (const projectId of projectIds) {
                                const allocation = projectAllocations[projectId]
                                const proportionalOutstanding = (allocation / invoice.amount) * invoice.outstanding

                                if (proportionalOutstanding > 0.01) {
                                    accountData.transactions.push({
                                        id: `${invoice.id}_${projectId}`,
                                        date: new Date(invoice.date),
                                        description: `Invoice ${invoice.number} - ${invoice.contact_name} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                        amount: proportionalOutstanding,
                                        source: 'invoice' as const,
                                        project_id: projectId,
                                        company_id: invoice.company_id
                                    })
                                }
                            }
                        } else {
                            accountData.transactions.push({
                                id: invoice.id,
                                date: new Date(invoice.date),
                                description: `Invoice ${invoice.number} - ${invoice.contact_name}`,
                                amount: invoice.outstanding,
                                source: 'invoice' as const,
                                project_id: undefined,
                                company_id: invoice.company_id
                            })
                        }
                    }
                }

            } else {
                const [statements, ledgers, invoices] = await Promise.all([
                    prisma.statement.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } }
                    }),
                    prisma.ledger.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } }
                    }),
                    prisma.invoice.findMany({
                        where: { chart_id: account.id, date: { lte: asOfDate } },
                        include: {
                            payments: {
                                where: { is_future: false, date: { lte: asOfDate } },
                                select: { amount: true }
                            },
                            contact: { select: { name: true } }
                        }
                    })
                ])

                for (const statement of statements) {
                    accountData.amount += Math.abs(statement.amount)
                    accountData.transactions.push({
                        id: statement.id,
                        date: statement.date,
                        description: statement.description,
                        amount: Math.abs(statement.amount),
                        source: 'statement' as const,
                        project_id: statement.project_id,
                        company_id: undefined
                    })
                }

                for (const ledger of ledgers) {
                    accountData.amount += Math.abs(ledger.amount)
                    accountData.transactions.push({
                        id: ledger.id,
                        date: ledger.date,
                        description: ledger.description,
                        amount: Math.abs(ledger.amount),
                        source: 'ledger' as const,
                        project_id: ledger.project_id,
                        company_id: undefined
                    })
                }

                for (const invoice of invoices) {
                    const totalPaid = invoice.payments.reduce((sum, payment) => sum + payment.amount, 0)
                    const outstanding = invoice.amount - totalPaid
                    if (Math.abs(outstanding) > 0.01) {
                        accountData.amount += Math.abs(outstanding)

                        const projectAllocations = invoice.project_allocations as any || {}
                        const projectIds = Object.keys(projectAllocations)

                        if (projectIds.length > 0) {
                            for (const projectId of projectIds) {
                                const allocation = projectAllocations[projectId]
                                const proportionalOutstanding = (allocation / invoice.amount) * outstanding

                                if (Math.abs(proportionalOutstanding) > 0.01) {
                                    accountData.transactions.push({
                                        id: `${invoice.id}_${projectId}`,
                                        date: invoice.date,
                                        description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                        amount: Math.abs(proportionalOutstanding),
                                        source: 'invoice' as const,
                                        project_id: projectId,
                                        company_id: invoice.company_id
                                    })
                                }
                            }
                        } else {
                            accountData.transactions.push({
                                id: invoice.id,
                                date: invoice.date,
                                description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''}`,
                                amount: Math.abs(outstanding),
                                source: 'invoice' as const,
                                project_id: undefined,
                                company_id: invoice.company_id
                            })
                        }
                    }
                }
            }

            if (accountData.amount !== 0 || ['2000', '2010'].includes(account.code)) {
                accountMap.set(account.id, accountData)
                balanceSheetData.liabilities.accounts.push(accountData)
            }
        }

        let totalEquity = 0
        for (const account of equityAccounts) {
            const accountData = {
                id: account.id,
                code: account.code,
                name: account.name,
                amount: 0,
                transactions: [] as any[],
                parent_id: account.parent_id,
                children: account.children
            }

            const [statements, ledgers, invoices] = await Promise.all([
                prisma.statement.findMany({
                    where: { chart_id: account.id, date: { lte: asOfDate } }
                }),
                prisma.ledger.findMany({
                    where: { chart_id: account.id, date: { lte: asOfDate } }
                }),
                prisma.invoice.findMany({
                    where: { chart_id: account.id, date: { lte: asOfDate } },
                    include: {
                        payments: {
                            where: { is_future: false, date: { lte: asOfDate } },
                            select: { amount: true }
                        },
                        contact: { select: { name: true } }
                    }
                })
            ])

            for (const statement of statements) {
                accountData.amount += statement.amount
                accountData.transactions.push({
                    id: statement.id,
                    date: statement.date,
                    description: statement.description,
                    amount: statement.amount,
                    source: 'statement' as const,
                    project_id: statement.project_id,
                    company_id: undefined
                })
            }

            for (const ledger of ledgers) {
                accountData.amount += ledger.amount
                accountData.transactions.push({
                    id: ledger.id,
                    date: ledger.date,
                    description: ledger.description,
                    amount: ledger.amount,
                    source: 'ledger' as const,
                    project_id: ledger.project_id,
                    company_id: undefined
                })
            }

            for (const invoice of invoices) {
                const totalPaid = invoice.payments.reduce((sum, payment) => sum + payment.amount, 0)
                const outstanding = invoice.amount - totalPaid
                if (Math.abs(outstanding) > 0.01) {
                    accountData.amount += outstanding

                    const projectAllocations = invoice.project_allocations as any || {}
                    const projectIds = Object.keys(projectAllocations)

                    if (projectIds.length > 0) {
                        for (const projectId of projectIds) {
                            const allocation = projectAllocations[projectId]
                            const proportionalOutstanding = (allocation / invoice.amount) * outstanding

                            if (Math.abs(proportionalOutstanding) > 0.01) {
                                accountData.transactions.push({
                                    id: `${invoice.id}_${projectId}`,
                                    date: invoice.date,
                                    description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                    amount: proportionalOutstanding,
                                    source: 'invoice' as const,
                                    project_id: projectId,
                                    company_id: invoice.company_id
                                })
                            }
                        }
                    } else {
                        accountData.transactions.push({
                            id: invoice.id,
                            date: invoice.date,
                            description: `Invoice ${invoice.number} - ${invoice.contact?.name || ''}`,
                            amount: outstanding,
                            source: 'invoice' as const,
                            project_id: undefined,
                            company_id: invoice.company_id
                        })
                    }
                }
            }

            totalEquity += accountData.amount
            accountMap.set(account.id, accountData)
        }

        const organizedAssets = assetAccounts.filter(acc => !acc.parent_id)
        const organizedLiabilities = liabilityAccounts.filter(acc => !acc.parent_id)

        calculateHierarchyTotals(organizedAssets, accountMap)
        calculateHierarchyTotals(organizedLiabilities, accountMap)

        balanceSheetData.assets.total = balanceSheetData.assets.accounts
            .filter((acc: any) => !acc.parent_id)
            .reduce((sum, acc) => sum + (accountMap.get(acc.id)?.amount || acc.amount || 0), 0)

        balanceSheetData.liabilities.total = balanceSheetData.liabilities.accounts
            .filter((acc: any) => !acc.parent_id)
            .reduce((sum, acc) => sum + (accountMap.get(acc.id)?.amount || acc.amount || 0), 0)

        for (const account of equityAccounts) {
            const accountData = accountMap.get(account.id)
            if (accountData && accountData.amount !== 0) {
                balanceSheetData.equity.accounts.push(accountData)
            }
        }

        const calculatedRetainedEarnings = balanceSheetData.assets.total - balanceSheetData.liabilities.total - totalEquity
        if (Math.abs(calculatedRetainedEarnings) > 0.01) {
            const retainedEarningsAccount = {
                id: 'retained_earnings',
                code: '3100',
                name: 'Retained Earnings',
                amount: calculatedRetainedEarnings,
                transactions: [{
                    id: 'calculated_retained_earnings',
                    date: asOfDate,
                    description: 'Calculated retained earnings (Assets - Liabilities - Equity)',
                    amount: calculatedRetainedEarnings,
                    source: 'statement' as const,
                    project_id: undefined,
                    company_id: undefined
                }],
                parent_id: null,
                children: []
            }
            balanceSheetData.equity.accounts.push(retainedEarningsAccount)
        }

        balanceSheetData.equity.total = totalEquity + calculatedRetainedEarnings

        balanceSheetData.assets.accounts = balanceSheetData.assets.accounts.map(acc => ({
            ...acc,
            amount: accountMap.get(acc.id)?.amount || acc.amount || 0,
            transactions: accountMap.get(acc.id)?.transactions || acc.transactions || []
        }))

        balanceSheetData.liabilities.accounts = balanceSheetData.liabilities.accounts.map(acc => ({
            ...acc,
            amount: accountMap.get(acc.id)?.amount || acc.amount || 0,
            transactions: accountMap.get(acc.id)?.transactions || acc.transactions || []
        }))

        return res.status(200).json(balanceSheetData)

    } catch (error) {
        console.error('Error generating Balance Sheet:', error)
        return res.status(500).json({ error: 'Failed to generate Balance Sheet' })
    }
}

export default withAuthentication(handler)