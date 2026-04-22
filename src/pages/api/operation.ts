import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const operations = await prisma.tankOperation.findMany({
                    orderBy: { start: 'desc' },
                    include: {
                        source_tank: true,
                        destination_tank: true
                    }
                })
                return res.status(200).json(operations)
            } catch (error) {
                console.error('Error fetching tank operations:', error)
                return res.status(500).json({error: 'Failed to fetch tank operations'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const operation = req.body
                const result = await prisma.tankOperation.create({
                    data: operation,
                    include: {
                        source_tank: true,
                        destination_tank: true
                    }
                })
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating tank operation:', error)
                return res.status(500).json({error: 'Failed to create tank operation'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const operation = req.body
                const result = await prisma.tankOperation.update({
                    where: { id: operation.id },
                    data: operation,
                    include: {
                        source_tank: true,
                        destination_tank: true
                    }
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating tank operation:', error)
                return res.status(500).json({error: 'Failed to update tank operation'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)