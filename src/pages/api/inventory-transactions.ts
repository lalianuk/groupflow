import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasViewAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const { invoiceId } = req.query

    if (!invoiceId || typeof invoiceId !== 'string') {
        return res.status(400).json({ error: 'Invoice ID is required' })
    }

    try {
        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            select: { type: true }
        })

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' })
        }

        if (!hasViewAccess(`${invoice.type}s`, undefined, req)) {
            return res.status(401).json({ error: 'Unauthorized' })
        }

        const transactions = await prisma.inventoryTransaction.findMany({
            where: { invoice_id: invoiceId },
            select: {
                id: true,
                tank_id: true,
                volume: true,
                cargo: true,
                cbm_mt: true,
                unit_cost: true,
                transaction_type: true
            }
        })

        return res.status(200).json(transactions)
    } catch (error) {
        console.error('Error fetching inventory transactions:', error)
        return res.status(500).json({ error: 'Failed to fetch inventory transactions' })
    }
}

export default withAuthentication(handler)
