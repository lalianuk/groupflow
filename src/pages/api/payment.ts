import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { paymentStruct } from '@/lib/interface'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('payments', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }
            try {
                const payments = await prisma.payment.findMany({
                    orderBy: { id: 'asc' },
                    include: {
                        invoice: { select: { number: true } },
                        contact: { select: { name: true } },
                    },
                })
                const response: paymentStruct[] = payments.map((payment) => ({
                    ...payment,
                    date: payment.date.getTime(),
                    invoiceNumber: payment.invoice?.number || '',
                    contact: payment.contact?.name || '',
                    invoice: undefined,
                    assignments: payment.assignments ? payment.assignments as Record<string, number> : null,
                    direction: payment.direction as 'pay-in' | 'pay-out' | 'refund-in' | 'refund-out'
                }))
                return res.status(200).json(response)
            } catch (error) {
                console.error('Error fetching payments:', error)
                return res.status(500).json({error: 'Failed to fetch payments'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('payments', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const {payment, breakdown} = req.body
                if (Object.keys(breakdown).length === 1) {
                    payment.invoice_id = Object.keys(breakdown)[0]
                }

                // Apply negative sign for refunds to maintain backwards compatibility
                if (payment.direction === 'refund-in' || payment.direction === 'refund-out') {
                    payment.amount = -Math.abs(payment.amount)
                }

                const result = await prisma.payment.create({
                    data: payment
                })
                if (Object.keys(breakdown).length > 1) {
                    let counter = 1
                    const breakdownData = Object.entries(breakdown).map(([invoiceId, amount]) => {
                        let processedAmount = amount
                        // Apply negative sign for refunds in breakdown too
                        if (payment.direction === 'refund-in' || payment.direction === 'refund-out') {
                            processedAmount = -Math.abs(amount as number)
                        }
                        return {
                            ...payment,
                            id: `${result.id}_${counter++}`,
                            payment_group_id: result.id,
                            invoice_id: invoiceId,
                            amount: processedAmount
                        }
                    })
                    await prisma.payment.createMany({
                        data: breakdownData
                    })
                }
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating payment:', error)
                return res.status(500).json({error: 'Failed to create payment'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('payments', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body
                await prisma.payment.deleteMany({
                    where: {OR: [{id}, {payment_group_id: id}]}
                })
                return res.status(200).json({ message: 'payments deleted successfully' })
            } catch (error) {
                console.error('Error deleting payment:', error)
                return res.status(500).json({error: 'Failed to delete payment'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('payments', undefined, req)) {
                return res.status(401).json({ error: 'Unauthorized' })
            }
            try {
                const { payment } = req.body
                const { id, ...rest } = payment

                // Apply negative sign for refunds during updates too
                if (rest.direction === 'refund-in' || rest.direction === 'refund-out') {
                    rest.amount = -Math.abs(rest.amount)
                }

                const updated = await prisma.payment.update({
                  where: { id },
                  data: rest,
                })
                return res.status(200).json(updated)
              } catch (error) {
                console.error('Error editing payment:', error)
                return res.status(500).json({ error: 'Failed to edit payment' })
              }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)
