import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { LedgerMetadata, StatementMetadata } from '@prisma/client'
import { getAvailableAccounts, hasAdminAccess, hasAreaEditAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {


    switch (req.method) {
        case 'GET': {
            const { type, admin } = req.query

            let data: StatementMetadata[] | LedgerMetadata[]
            if (type === 'statements') {
                data = await prisma.statementMetadata.findMany({
                    orderBy: {id: 'asc'},
                })
            } else if (type === 'ledgers') {
                data = await prisma.ledgerMetadata.findMany({
                    where: {is_employee: false},
                    orderBy: {id: 'asc'},
                })
            } else if (type === 'emp_ledgers') {
                data = await prisma.ledgerMetadata.findMany({
                    where: {is_employee: true},
                    orderBy: {id: 'asc'},
                })
            } else {
                return res.status(400).json({error: 'Invalid type'})
            }

            if (admin === 'true' && hasAdminAccess(req)) {
                return res.status(200).json(data)
            }

            const accessibleAccounts = getAvailableAccounts(type, req)
            if (accessibleAccounts.includes('*')) {
                return res.status(200).json(data)
            } else {
                const filteredData = data.filter(item => accessibleAccounts.includes(item.id))
                return res.status(200).json(filteredData)
            }
        }
        case 'POST': {
            const { type, data } = req.body

            if (!hasAreaEditAccess(type, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }
            if (type === 'employee') return res.status(400).json({error: 'Employee accounts are not editable'})

            try {
                let result: StatementMetadata | LedgerMetadata
                if (type === 'statements') {
                    const { company_id, is_cash, is_employee, ...restData } = data
                    const createData = company_id
                        ? { ...restData, company: { connect: { id: company_id } } }
                        : restData

                    result = await prisma.statementMetadata.create({
                        data: createData
                    })
                } else if (type === 'ledgers') {
                    const { company_id, ...restData } = data
                    const createData = company_id
                        ? { ...restData, company: { connect: { id: company_id } } }
                        : restData

                    result = await prisma.ledgerMetadata.create({
                        data: createData
                    })
                } else {
                    return res.status(400).json({error: 'Invalid type'})
                }

                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating account:', error)
                return res.status(500).json({error: 'Failed to create account'})
            }
        }
        case 'PATCH': {
            const { type, data } = req.body

            if (!hasAreaEditAccess(type, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }
            if (type === 'employee') return res.status(400).json({error: 'Employee accounts are not editable'})

            try {
                let result: StatementMetadata | LedgerMetadata
                if (type === 'statements') {
                    const { company_id, is_cash, is_employee, ...restData } = data
                    const updateData = company_id
                        ? { ...restData, company: { connect: { id: company_id } } }
                        : restData

                    result = await prisma.statementMetadata.update({
                        where: { id: data.id },
                        data: updateData
                    })
                } else if (type === 'ledgers') {
                    const { company_id, ...restData } = data
                    const updateData = company_id
                        ? { ...restData, company: { connect: { id: company_id } } }
                        : restData

                    result = await prisma.ledgerMetadata.update({
                        where: { id: data.id },
                        data: updateData
                    })
                } else {
                    return res.status(400).json({error: 'Invalid type'})
                }

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating account:', error)
                return res.status(500).json({error: 'Failed to update account'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)
