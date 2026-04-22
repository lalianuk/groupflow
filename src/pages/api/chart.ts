import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { NextApiRequest, NextApiResponse } from 'next'
import { ChartOfAccounts } from '@prisma/client'
import DEFAULT_CHART from '@/lib/default_chart.json'

async function createDefaultChart() {
    try {
        await prisma.chartOfAccounts.deleteMany()
        const accountsWithoutParents = DEFAULT_CHART.map(({ parent_code, ...account }) => account)
        await prisma.chartOfAccounts.createMany({
            data: accountsWithoutParents,
            skipDuplicates: true
        })
        const accountsWithParents = DEFAULT_CHART.filter(account => account.parent_code)
        for (const account of accountsWithParents) {
            const parentAccount = await prisma.chartOfAccounts.findFirst({
                where: { code: account.parent_code }
            })
            if (parentAccount) {
                await prisma.chartOfAccounts.update({
                    where: { code: account.code },
                    data: { parent_id: parentAccount.id }
                })
            }
        }
        return true
    } catch (error) {
        console.error('Error creating default chart:', error)
        return false
    }
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
    switch (req.method) {
        case 'GET': {

            const { init } = req.query
            if (init) {
                const accounts = await prisma.chartOfAccounts.findMany({
                    select: {id: true}
                })
                if (accounts.length === 0) {
                    await createDefaultChart()
                }
                return res.status(200).json(accounts)
            }

            if (!hasViewAccess('chart', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const accounts = await prisma.chartOfAccounts.findMany({
                    include: {
                        children: true,
                        parent: true
                    },
                    orderBy: [
                        { code: 'asc' }
                    ]
                })

                return res.status(200).json(accounts)
            } catch (error) {
                console.error('Error fetching chart of accounts:', error)
                return res.status(500).json({error: 'Failed to fetch chart of accounts'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('chart', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const accountData = req.body as Omit<ChartOfAccounts, 'id'>
                const result = await prisma.chartOfAccounts.create({
                    data: accountData
                })

                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating account:', error)
                return res.status(500).json({error: 'Failed to create account'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('chart', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id, children, parent, ...accountData } = req.body as ChartOfAccounts & {
                    children?: any
                    parent?: any
                }
                const result = await prisma.chartOfAccounts.update({
                    where: { id },
                    data: accountData
                })

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating account:', error)
                return res.status(500).json({error: 'Failed to update account'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('chart', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body

                const accountWithChildren = await prisma.chartOfAccounts.findUnique({
                    where: { id },
                    include: { children: true }
                })
                if (accountWithChildren!.children.length > 0) {
                    return res.status(400).json({error: 'Cannot delete account with child accounts. Please delete or reassign child accounts first.'})
                }
                await prisma.chartOfAccounts.delete({
                    where: { id }
                })

                return res.status(200).json({message: 'Account deleted successfully'})
            } catch (error) {
                console.error('Error deleting account:', error)
                return res.status(500).json({error: 'Failed to delete account'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)