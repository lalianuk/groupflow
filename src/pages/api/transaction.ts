import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import {
    getAvailableAccounts, hasAccountAccess, hasEditAccess, hasViewAccess
} from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {


    switch (req.method) {
        case 'GET': {
            const { account, from, batchSize, type } = req.query

            if (
                !hasViewAccess(type as any, account as string, req) ||
                !hasAccountAccess(type as any, account as string, req)
            ) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            if (type === 'statements') {
                const data = await prisma.statement.findMany({
                    orderBy: {id: 'asc'},
                    where: {account_id: account as string},
                    skip: parseInt(from as string),
                    take: parseInt(batchSize as string)
                })
                return res.status(200).json(data)
            } else if (type === 'ledgers' || type === 'emp_ledgers') {
                const data = await prisma.ledger.findMany({
                    orderBy: {id: 'asc'},
                    where: {account_id: account as string},
                    skip: parseInt(from as string),
                    take: parseInt(batchSize as string)
                })
                return res.status(200).json(data)
            } else {
                return res.status(400).json({error: 'Invalid type'})
            }
        }
        case 'POST': {
            const { type, transactions, account } = req.body

            if (
                !hasEditAccess(type, account, req) ||
                !hasAccountAccess(type, account, req)
            ) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                if (!transactions || !Array.isArray(transactions)) {
                    return res.status(400).json({error: 'Transactions must be provided as an array'})
                }

                const transactionsWithAccount = transactions.map(t => ({
                    ...t,
                    id: undefined,
                    account_id: account
                }))

                let result
                if (type === 'statements') {
                    result = await prisma.statement.createMany({
                        data: transactionsWithAccount,
                        skipDuplicates: true
                    })
                } else if (type === 'ledgers') {
                    result = await prisma.ledger.createMany({
                        data: transactionsWithAccount,
                        skipDuplicates: true
                    })
                } else if (type === 'emp_ledgers') {
                    result = await prisma.ledger.createMany({
                        data: transactionsWithAccount.map(t => ({
                            ...t,
                            employee_id: account
                        })),
                        skipDuplicates: true
                    })
                } else {
                    return res.status(400).json({error: 'Invalid type'})
                }

                return res.status(201).json({
                    message: `${result.count} transactions created`,
                    count: result.count
                })
            } catch (error) {
                console.error('Error creating transaction(s):', error)
                return res.status(500).json({error: 'Failed to create transaction(s)'})
            }
        }
        case 'PATCH': {
            const { type, transaction, account } = req.body

            if (
                !hasEditAccess(type, account, req) ||
                !hasAccountAccess(type, account, req)
            ) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            const { id, ...rest } = transaction
            try {
                let result
                if (type === 'statements') {
                    result = await prisma.statement.update({
                        where: { id: transaction.id },
                        data: rest
                    })
                } else if (type === 'ledgers') {
                    result = await prisma.ledger.update({
                        where: { id: transaction.id },
                        data: rest
                    })
                } else if (type === 'emp_ledgers') {
                    const { employee_id, ...rest2 } = rest
                    result = await prisma.ledger.update({
                        where: { id: transaction.id },
                        data: rest2
                    })
                } else {
                    return res.status(400).json({error: 'Invalid type'})
                }

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating transaction:', error)
                return res.status(500).json({error: 'Failed to update transaction'})
            }
        }
        case 'DELETE': {
            const { type, id, account } = req.body

            if (
                !hasEditAccess(type, account, req) ||
                !getAvailableAccounts(type, req).includes(account as string)
            ) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                if (type === 'statements') {
                    await prisma.statement.delete({
                        where: {id}
                    })
                } else if (type === 'ledgers' || type === 'emp_ledgers') {
                    await prisma.ledger.delete({
                        where: {id}
                    })
                } else {
                    return res.status(400).json({error: 'Invalid type'})
                }

                return res.status(200).json({message: 'Transaction deleted successfully'})
            } catch (error) {
                console.error('Error deleting transaction:', error)
                return res.status(500).json({error: 'Failed to delete transaction'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)