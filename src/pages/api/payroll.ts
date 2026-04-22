import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { PayrollEmployee } from '@prisma/client'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('payroll', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const payrolls = await prisma.payroll.findMany({
                    orderBy: { period_start: 'desc' },
                    include: { employees: true }
                })
                return res.status(200).json(payrolls)
            } catch (error) {
                console.error('Error fetching payrolls:', error)
                return res.status(500).json({error: 'Failed to fetch payrolls'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('payroll', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { employees, ...payrollData } = req.body

                const payroll = await prisma.payroll.create({
                    data: {
                        ...payrollData,
                        period_start: new Date(payrollData.period_start),
                        period_end: new Date(payrollData.period_end),
                        payment_date: new Date(payrollData.payment_date),
                        employee_id: employees.map((emp: PayrollEmployee) => emp.employee_id),
                        total_amount: employees.reduce((acc: number, emp: PayrollEmployee) => acc + emp.net_amount, 0)
                    }
                })

                await Promise.all([
                    prisma.payrollEmployee.createMany({
                        data: employees.map((emp: PayrollEmployee) => {
                            const {id, ...rest} = emp
                            return {
                                ...rest,
                                payroll_id: payroll.id,
                            }
                        })
                    }),
                    prisma.ledger.createMany({
                        data: employees.map((emp: PayrollEmployee) => ({
                            date: payroll.payment_date,
                            description: `Salary - ${payroll.period_start.toLocaleString('default', { month: 'long', year: 'numeric' })}`,
                            amount: emp.net_amount,
                            employee_id: emp.employee_id,
                            account_id: emp.employee_id,
                            payroll_id: payroll.id,
                        }))
                    })
                ])

                return res.status(201).json(payroll)
            } catch (error) {
                console.error('Error creating payroll:', error)
                return res.status(500).json({error: 'Failed to create payroll'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('payroll', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body
                await prisma.ledger.deleteMany({
                    where: { payroll_id: id }
                })
                await prisma.payrollEmployee.deleteMany({
                    where: { payroll_id: id }
                })
                await prisma.payroll.delete({
                    where: { id }
                })
                return res.status(200).json({message: 'Payroll deleted successfully'})
            } catch (error) {
                console.error('Error deleting payroll:', error)
                return res.status(500).json({error: 'Failed to delete payroll'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)