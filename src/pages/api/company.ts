import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('companies', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const companies = await prisma.company.findMany({
                    orderBy: {id: 'asc'},
                    omit: {file: true}
                })
                return res.status(200).json(companies)
            } catch (error) {
                console.error('Error fetching companies:', error)
                return res.status(500).json({error: 'Failed to fetch companies'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('companies', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const company = req.body
                const result = await prisma.company.create({
                    data: company
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error creating company:', error)
                return res.status(500).json({error: 'Failed to create company'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('companies', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const company = req.body
                const { id, file, has_file, ...companyWithoutId } = company
                const result = await prisma.company.update({
                    where: { id: company.id },
                    data: companyWithoutId
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating company:', error)
                return res.status(500).json({error: 'Failed to update company'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)