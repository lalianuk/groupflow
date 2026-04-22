import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasViewAccess } from '@/lib/auth/authorization'
import { plDataStruct } from '@/lib/interface'

async function calculateFIFOCostOfSales(
    start: Date,
    end: Date
): Promise<{ cost: number, transactions: any[] }> {
    const salesInvoices = await prisma.invoice.findMany({
        where: {
            type: 'sale',
            is_inventory: true,
            date: {
                gte: start,
                lte: end
            }
        },
        include: {
            inventory_transactions: {
                where: { transaction_type: 'sale' }
            }
        }
    })

    let totalCOGS = 0
    const cogsTransactions = []

    for (const invoice of salesInvoices) {
        for (const saleTransaction of invoice.inventory_transactions) {
            const consumedPurchases = await prisma.inventoryTransaction.findMany({
                where: {
                    consumed_by: {
                        has: invoice.id
                    },
                    transaction_type: 'purchase'
                }
            })

            let saleCost = 0
            for (const purchase of consumedPurchases) {
                const totalConsumedVolume = purchase.volume - (purchase.remaining_volume || 0)
                const consumingInvoices = purchase.consumed_by || []

                if (consumingInvoices.length > 0 && totalConsumedVolume > 0) {
                    const proportionalVolume = saleTransaction.volume * (purchase.volume / totalConsumedVolume)
                    const proportionalCost = proportionalVolume * purchase.unit_cost
                    saleCost += proportionalCost
                }
            }

            if (saleCost > 0) {
                totalCOGS += saleCost

                const projectAllocations = invoice.project_allocations as any || {}
                const projectIds = Object.keys(projectAllocations)

                if (projectIds.length > 0) {
                    for (const projectId of projectIds) {
                        const allocation = projectAllocations[projectId]
                        const proportionalCogs = (allocation / invoice.amount) * saleCost

                        if (proportionalCogs > 0.01) {
                            cogsTransactions.push({
                                id: `cogs_${invoice.id}_${saleTransaction.id}_${projectId}`,
                                date: invoice.date,
                                description: `COGS for Invoice ${invoice.number} - ${saleTransaction.volume} MT (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                amount: proportionalCogs,
                                source: 'inventory' as const,
                                project_id: projectId,
                                company_id: invoice.company_id || undefined
                            })
                        }
                    }
                } else {
                    cogsTransactions.push({
                        id: `cogs_${invoice.id}_${saleTransaction.id}`,
                        date: invoice.date,
                        description: `COGS for Invoice ${invoice.number} - ${saleTransaction.volume} MT`,
                        amount: saleCost,
                        source: 'inventory' as const,
                        project_id: undefined,
                        company_id: invoice.company_id || undefined
                    })
                }
            }
        }
    }

    return { cost: totalCOGS, transactions: cogsTransactions }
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

    if (!hasViewAccess('profit-loss', undefined, req)) {
        return res.status(401).json({ error: 'Unauthorized' })
    }

    try {
        const { start, end } = req.query

        if (!start || !end) {
            return res.status(400).json({ error: 'Start and end dates are required' })
        }

        const startDate = new Date(start as string)
        const endDate = new Date(end as string)

        const chartAccounts = await prisma.chartOfAccounts.findMany({
            where: {
                category: {
                    in: ['revenue', 'expense']
                }
            },
            include: {
                parent: true,
                children: true
            }
        })

        const revenueAccounts = chartAccounts.filter(acc => acc.category === 'revenue')
        const expenseAccounts = chartAccounts.filter(acc => acc.category === 'expense')

        const plData: plDataStruct = {
            revenue: {
                total: 0,
                accounts: []
            },
            expenses: {
                total: 0,
                cost_of_goods_sold: 0,
                accounts: []
            },
            net_profit: 0,
            period: {
                start: startDate.getTime(),
                end: endDate.getTime()
            }
        }

        const accountMap = new Map<string, any>()

        for (const account of revenueAccounts) {
            const accountData = {
                id: account.id,
                code: account.code,
                name: account.name,
                amount: 0,
                transactions: [] as any[],
                parent_id: account.parent_id,
                children: account.children
            }

            const [invoices, ledgers, statements] = await Promise.all([
                prisma.invoice.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                }),
                prisma.ledger.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                }),
                prisma.statement.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                })
            ])

            for (const invoice of invoices) {
                const projectAllocations = invoice.project_allocations as any || {}
                const projectIds = Object.keys(projectAllocations)

                if (projectIds.length > 0) {
                    for (const projectId of projectIds) {
                        const allocation = projectAllocations[projectId]

                        if (allocation > 0.01) {
                            accountData.amount += allocation
                            accountData.transactions.push({
                                id: `${invoice.id}_${projectId}`,
                                date: invoice.date,
                                description: `Invoice ${invoice.number} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                amount: allocation,
                                source: 'invoice' as const,
                                project_id: projectId,
                                company_id: invoice.company_id || undefined
                            })
                        }
                    }
                } else {
                    accountData.amount += invoice.amount
                    accountData.transactions.push({
                        id: invoice.id,
                        date: invoice.date,
                        description: `Invoice ${invoice.number}`,
                        amount: invoice.amount,
                        source: 'invoice' as const,
                        project_id: undefined,
                        company_id: invoice.company_id || undefined
                    })
                }
            }

            for (const ledger of ledgers) {
                accountData.amount += ledger.amount
                accountData.transactions.push({
                    id: ledger.id,
                    date: ledger.date,
                    description: ledger.description,
                    amount: ledger.amount,
                    source: 'ledger' as const,
                    project_id: ledger.project_id || undefined,
                    company_id: undefined
                })
            }

            for (const statement of statements) {
                accountData.amount += statement.amount
                accountData.transactions.push({
                    id: statement.id,
                    date: statement.date,
                    description: statement.description,
                    amount: statement.amount,
                    source: 'statement' as const,
                    project_id: statement.project_id || undefined,
                    company_id: undefined
                })
            }

            if (accountData.amount !== 0 || accountData.transactions.length > 0) {
                accountMap.set(account.id, accountData)
                plData.revenue.accounts.push(accountData)
            }
        }

        for (const account of expenseAccounts) {
            const accountData = {
                id: account.id,
                code: account.code,
                name: account.name,
                amount: 0,
                transactions: [] as any[],
                parent_id: account.parent_id,
                children: account.children
            }

            const [invoices, ledgers, statements] = await Promise.all([
                prisma.invoice.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                }),
                prisma.ledger.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                }),
                prisma.statement.findMany({
                    where: {
                        chart_id: account.id,
                        date: {
                            gte: startDate,
                            lte: endDate
                        }
                    }
                })
            ])

            for (const invoice of invoices) {
                const projectAllocations = invoice.project_allocations as any || {}
                const projectIds = Object.keys(projectAllocations)

                if (projectIds.length > 0) {
                    for (const projectId of projectIds) {
                        const allocation = projectAllocations[projectId]

                        if (allocation > 0.01) {
                            accountData.amount += allocation
                            accountData.transactions.push({
                                id: `${invoice.id}_${projectId}`,
                                date: invoice.date,
                                description: `Invoice ${invoice.number} (${allocation.toLocaleString()} of ${invoice.amount.toLocaleString()})`,
                                amount: allocation,
                                source: 'invoice' as const,
                                project_id: projectId,
                                company_id: invoice.company_id || undefined
                            })
                        }
                    }
                } else {
                    accountData.amount += invoice.amount
                    accountData.transactions.push({
                        id: invoice.id,
                        date: invoice.date,
                        description: `Invoice ${invoice.number}`,
                        amount: invoice.amount,
                        source: 'invoice' as const,
                        project_id: undefined,
                        company_id: invoice.company_id || undefined
                    })
                }
            }

            for (const ledger of ledgers) {
                const expenseAmount = Math.abs(ledger.amount)
                accountData.amount += expenseAmount
                accountData.transactions.push({
                    id: ledger.id,
                    date: ledger.date,
                    description: ledger.description,
                    amount: expenseAmount,
                    source: 'ledger' as const,
                    project_id: ledger.project_id || undefined,
                    company_id: undefined
                })
            }

            for (const statement of statements) {
                const expenseAmount = Math.abs(statement.amount)
                accountData.amount += expenseAmount
                accountData.transactions.push({
                    id: statement.id,
                    date: statement.date,
                    description: statement.description,
                    amount: expenseAmount,
                    source: 'statement' as const,
                    project_id: statement.project_id || undefined,
                    company_id: undefined
                })
            }

            if (accountData.amount !== 0 || accountData.transactions.length > 0) {
                accountMap.set(account.id, accountData)
                plData.expenses.accounts.push(accountData)
            }
        }

        const { cost: costOfGoodsSold, transactions: cogsTransactions } = await calculateFIFOCostOfSales(startDate, endDate)

        if (costOfGoodsSold > 0) {
            const cogsAccount = {
                id: 'cogs_account',
                code: '5000',
                name: 'Cost of Goods Sold (FIFO)',
                amount: costOfGoodsSold,
                transactions: cogsTransactions,
                parent_id: null,
                children: []
            }
            plData.expenses.accounts.push(cogsAccount)
        }

        plData.expenses.cost_of_goods_sold = costOfGoodsSold

        const organizedRevenue = revenueAccounts.filter(acc => !acc.parent_id)
        const organizedExpenses = expenseAccounts.filter(acc => !acc.parent_id)

        calculateHierarchyTotals(organizedRevenue, accountMap)
        calculateHierarchyTotals(organizedExpenses, accountMap)

        plData.revenue.total = plData.revenue.accounts
            .filter((acc: any) => !acc.parent_id)
            .reduce((sum, acc) => sum + (accountMap.get(acc.id)?.amount || acc.amount || 0), 0)

        plData.expenses.total = plData.expenses.accounts
            .filter((acc: any) => !acc.parent_id)
            .reduce((sum, acc) => sum + (accountMap.get(acc.id)?.amount || acc.amount || 0), 0)

        plData.revenue.accounts = plData.revenue.accounts.map(acc => ({
            ...acc,
            amount: accountMap.get(acc.id)?.amount || acc.amount || 0,
            transactions: accountMap.get(acc.id)?.transactions || acc.transactions || []
        }))

        plData.expenses.accounts = plData.expenses.accounts.map(acc => ({
            ...acc,
            amount: accountMap.get(acc.id)?.amount || acc.amount || 0,
            transactions: accountMap.get(acc.id)?.transactions || acc.transactions || []
        }))

        plData.net_profit = plData.revenue.total - plData.expenses.total

        return res.status(200).json(plData)

    } catch (error) {
        console.error('Error generating P&L:', error)
        return res.status(500).json({ error: 'Failed to generate P&L statement' })
    }
}

export default withAuthentication(handler)