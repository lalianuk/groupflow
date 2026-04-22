import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('employees', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const employees = await prisma.employee.findMany({
                    orderBy: { first_name: 'asc' },
                    include: {
                        company: {
                            select: {
                                id: true,
                                name: true
                            }
                        }
                    }
                })
                return res.status(200).json(employees)
            } catch (error) {
                console.error('Error fetching employees:', error)
                return res.status(500).json({error: 'Failed to fetch employees'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('employees', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const employee = req.body
                const result = await prisma.employee.create({
                    data: employee
                })
                await prisma.ledgerMetadata.create({
                    data: {
                        id: result.id,
                        display_name: `${result.first_name} ${result.last_name}`,
                        currency: 'AED',
                        is_employee: true
                    }
                })
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating employee:', error)
                return res.status(500).json({error: 'Failed to create employee'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('employees', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const employee = req.body
                const result = await prisma.employee.update({
                    where: { id: employee.id },
                    data: employee
                })
                await prisma.ledgerMetadata.update({
                    where: { id: result.id },
                    data: {
                        display_name: `${result.first_name} ${result.last_name}`,
                    }
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating employee:', error)
                return res.status(500).json({error: 'Failed to update employee'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('employees', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body

                const payrollsWithEmployee = await prisma.payroll.findMany({
                    where: {
                        employee_id: {
                            has: id
                        }
                    }
                })
                if (payrollsWithEmployee.length > 0) {
                    return res.status(400).json({
                        error: 'Cannot delete employee as they are referenced in payroll records'
                    })
                }

                await prisma.ledger.deleteMany({
                    where: { employee_id: id }
                })
                await prisma.ledgerMetadata.deleteMany({
                    where: { id }
                })
                await prisma.employee.delete({
                    where: { id }
                })

                return res.status(200).json({message: 'Employee deleted successfully'})
            } catch (error) {
                console.error('Error deleting employee:', error)
                return res.status(500).json({error: 'Failed to delete employee'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)