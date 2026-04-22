import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess, hasAdminAccess, getAvailableProjectCompanies } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('projects', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const availableCompanies = getAvailableProjectCompanies(req)
                const shouldFilterByCompany = !hasAdminAccess(req) && !availableCompanies.includes('*')

                const projects = await prisma.project.findMany({
                    where: shouldFilterByCompany ? {
                        company_id: {
                            in: availableCompanies
                        }
                    } : undefined,
                    orderBy: {id: 'asc'},
                    include: {
                        company: {
                            select: { id: true, name: true }
                        }
                    }
                })

                return res.status(200).json(projects)
            } catch (error) {
                console.error('Error fetching projects:', error)
                return res.status(500).json({error: 'Failed to fetch projects'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('projects', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const project = req.body
                const result = await prisma.project.create({
                    data: project
                })
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating project:', error)
                return res.status(500).json({error: 'Failed to create project'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('projects', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const project = req.body
                const result = await prisma.project.update({
                    where: { id: project.id },
                    data: project
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating project:', error)
                return res.status(500).json({error: 'Failed to update project'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('projects', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body
                await prisma.project.delete({
                    where: { id }
                })
                return res.status(200).json({message: 'Project deleted successfully'})
            } catch (error) {
                console.error('Error deleting project:', error)
                return res.status(500).json({error: 'Failed to delete project'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)