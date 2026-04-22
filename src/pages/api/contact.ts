import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { contactStruct } from '@/lib/interface'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('contacts', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const contacts = await prisma.contact.findMany({
                    orderBy: { id: 'asc' },
                    include: {
                        invoices: {
                            select: {amount: true}
                        },
                        payments: {
                            select: {amount: true, is_future: true},
                            where: {invoice_id: {not: null}}
                        }
                    }
                })
                const response: contactStruct[] = contacts.map((contact) => {
                    const invoiced = contact.invoices.reduce((sum, inv) => sum + inv.amount, 0)
                    const total_payments = contact.payments
                        .filter(p => !p.is_future)
                        .reduce((sum, p) => sum + p.amount, 0)
                    const total_planned = contact.payments
                        .filter(p => p.is_future)
                        .reduce((sum, p) => sum + p.amount, 0)
                    const outstanding = invoiced - total_payments
                    return {
                        ...contact,
                        invoiced,
                        total_payments,
                        total_planned,
                        outstanding,
                    }
                })
                return res.status(200).json(response)
            } catch (error) {
                console.error('Error fetching contacts:', error)
                return res.status(500).json({error: 'Failed to fetch contacts'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('contacts', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const contact = req.body
                const result = await prisma.contact.create({
                    data: contact
                })
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating contact:', error)
                return res.status(500).json({error: 'Failed to create contact'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('contacts', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const contact = req.body
                const result = await prisma.contact.update({
                    where: { id: contact.id },
                    data: contact
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating contact:', error)
                return res.status(500).json({error: 'Failed to update contact'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('contacts', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body
                await prisma.contact.delete({
                    where: { id }
                })
                return res.status(200).json({message: 'Contact deleted successfully'})
            } catch (error) {
                console.error('Error deleting contact:', error)
                return res.status(500).json({error: 'Failed to delete contact'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)