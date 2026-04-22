import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess } from '@/lib/auth/authorization'
import { Prisma } from '@prisma/client'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'POST': {
            if (!hasEditAccess('reconciliation', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const {type, id, chart_id, payment_allocations} = req.body

                if (type === 'invoice') {
                    await prisma.invoice.updateMany({
                        where: { id: { in: id } },
                        data: { chart_id: chart_id }
                    })
                    return res.status(200).json({message: 'Invoices reconciled successfully'})
                } else if (type === 'statements') {
                    await prisma.statement.updateMany({
                        where: { id: { in: id } },
                        data: {
                            chart_id: chart_id || null,
                            payment_allocations: payment_allocations || Prisma.JsonNull
                        }
                    })
                    return res.status(200).json({message: 'Statements reconciled successfully'})
                } else if (type === 'ledgers') {
                    await prisma.ledger.updateMany({
                        where: { id: { in: id } },
                        data: {
                            chart_id: chart_id || null,
                            payment_allocations: payment_allocations || Prisma.JsonNull
                        }
                    })
                    return res.status(200).json({message: 'Ledgers reconciled successfully'})
                }
                return res.status(400).json({error: 'Invalid type'})
            } catch (error) {
                console.error('Error reconciling:', error)
                return res.status(500).json({error: 'Failed to reconcile'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('reconciliation', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { type, id } = req.body

                if (type === 'invoice') {
                    await prisma.invoice.updateMany({
                        where: { id: { in: id } },
                        data: { chart_id: null }
                    })
                    return res.status(200).json({message: 'Invoices unreconciled successfully'})
                } else if (type === 'statements') {
                    await prisma.statement.updateMany({
                        where: { id: { in: id } },
                        data: { chart_id: null, payment_allocations: Prisma.JsonNull }
                    })
                    return res.status(200).json({message: 'Statements unreconciled successfully'})
                } else if (type === 'ledgers') {
                    await prisma.ledger.updateMany({
                        where: { id: { in: id } },
                        data: { chart_id: null, payment_allocations: Prisma.JsonNull }
                    })
                    return res.status(200).json({message: 'Ledgers unreconciled successfully'})
                }
                return res.status(200).json({message: 'Reconciliation deleted successfully'})
            } catch (error) {
                console.error('Error deleting reconciliation:', error)
                return res.status(500).json({error: 'Failed to delete reconciliation'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)