import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasAdminAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    if (!hasAdminAccess(req)) {
        return res.status(403).json({ error: 'Admin access required' })
    }

    try {
        const projectCompanies = await prisma.project.findMany({
            select: {
                company_id: true,
                company: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            },
            distinct: ['company_id']
        })

        const uniqueCompanies = projectCompanies
            .map(p => p.company)
            .filter(company => company && company.id.trim() !== '')
            .sort()

        const companyList = uniqueCompanies.map(company => ({
            id: company.id,
            display_name: company.name
        }))

        return res.status(200).json(companyList)
    } catch (error) {
        console.error('Error fetching project companies:', error)
        return res.status(500).json({ error: 'Failed to fetch project companies' })
    }
}

export default withAuthentication(handler)
