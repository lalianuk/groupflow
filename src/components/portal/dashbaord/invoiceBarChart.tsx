import { useMemo, useEffect, useState } from 'react'
import { Paper, Text, Group, Box, Stack } from '@mantine/core'
import { BarChart3 } from 'lucide-react'
import { addDays, addMonths, isBefore, isWithinInterval } from 'date-fns'
import { useDispatch, useSelector } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { RootState } from '@/redux/store'
import { invoiceStatusTypes, invoiceStruct } from '@/lib/interface'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts'
import { ChartContainer } from '@/components/ui/chart'
import { getInvoiceList, getPaymentList } from '@/lib/IO'

const AEDformatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'AED',
})

export default function InvoiceBreakdownCard() {
    const dispatch = useDispatch()

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const payments = useSelector((state: RootState) => state.data.payments)
    const [invoices, setInvoices] = useState<invoiceStruct[]>([])

    useEffect(() => {
        if (!sales.didFetch) {
            getInvoiceList('sale').then((data) => {
                dispatch(dataStore.setSales(data))
            })
        }
        if (!purchases.didFetch) {
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
            })
        }
        if (!payments.didFetch) {
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
            })
        }
    }, [sales.didFetch, purchases.didFetch, payments.didFetch, dispatch])

    useEffect(() => {
        if (sales.didFetch && purchases.didFetch) {
            setInvoices([...sales.data, ...purchases.data])
        }
    }, [sales, purchases])

    const chartData = useMemo(() => {
        if (payments.data.length === 0) return []

        const today = new Date()
        const nextWeek = addDays(today, 7)
        const nextMonth = addMonths(today, 1)

        let overdue = { Receivables: 0, Payables: 0 }
        let nextWeekData = { Receivables: 0, Payables: 0 }
        let nextMonthData = { Receivables: 0, Payables: 0 }
        let longer = { Receivables: 0, Payables: 0 }

        invoices.forEach(inv => {
            if (inv.status === invoiceStatusTypes.refund) return

            const paymentPlan = payments.data.filter(p => p.invoice_id === inv.id && p.is_future)
            let remainingAmount = inv.outstanding

            if (paymentPlan.length > 0) {
                paymentPlan.forEach(payment => {
                    const paymentAmount = Math.min(payment.amount, remainingAmount)
                    if (isBefore(payment.date, today)) {
                        overdue[inv.type === 'sale' ? 'Receivables' : 'Payables'] += paymentAmount
                    } else if (isWithinInterval(payment.date, { start: today, end: nextWeek })) {
                        nextWeekData[inv.type === 'sale' ? 'Receivables' : 'Payables'] += paymentAmount
                    } else if (isWithinInterval(payment.date, { start: nextWeek, end: nextMonth })) {
                        nextMonthData[inv.type === 'sale' ? 'Receivables' : 'Payables'] += paymentAmount
                    } else {
                        longer[inv.type === 'sale' ? 'Receivables' : 'Payables'] += paymentAmount
                    }
                    remainingAmount -= paymentAmount
                })
            }

            if (remainingAmount > 0) {
                if (isBefore(inv.due, today)) {
                    overdue[inv.type === 'sale' ? 'Receivables' : 'Payables'] += remainingAmount
                } else if (isWithinInterval(inv.due, { start: today, end: nextWeek })) {
                    nextWeekData[inv.type === 'sale' ? 'Receivables' : 'Payables'] += remainingAmount
                } else if (isWithinInterval(inv.due, { start: nextWeek, end: nextMonth })) {
                    nextMonthData[inv.type === 'sale' ? 'Receivables' : 'Payables'] += remainingAmount
                } else {
                    longer[inv.type === 'sale' ? 'Receivables' : 'Payables'] += remainingAmount
                }
            }
        })

        return [
            { category: 'Overdue', ...overdue },
            { category: 'Next Week', ...nextWeekData },
            { category: 'Next Month', ...nextMonthData },
            { category: 'Longer', ...longer },
        ]
    }, [invoices, payments.data])

    const chartConfig = {
        Receivables: {
            label: "Receivables",
            color: "var(--mantine-color-teal-6)"
        },
        Payables: {
            label: "Payables",
            color: "var(--mantine-color-red-6)"
        }
    }

    return (
        <Paper
            radius="md"
            withBorder
            style={{overflow: 'hidden'}}
        >
            <Stack gap={0} h={300}>
                <Group justify="space-between" align="center" p="md" h={60}>
                    <Group gap="xs">
                        <BarChart3 size={18} className="text-muted-foreground" />
                        <Text fw={500}>Invoice Breakdown</Text>
                    </Group>
                </Group>

                <Box pt={0} h={170}>
                    <ChartContainer config={chartConfig} className='h-[240px] w-full'>
                        <BarChart
                            data={chartData}
                            margin={{ top: 3, right: 16, bottom: 3, left: 0 }}
                        >
                            <CartesianGrid
                                strokeDasharray="0"
                                stroke="var(--mantine-color-gray-3)"
                            />
                            <XAxis
                                dataKey="category"
                                tickLine={false}
                                axisLine={true}
                                tickMargin={6}
                                fontSize={10}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                tickMargin={0}
                                fontSize={10}
                                tickFormatter={(value) => AEDformatter.format(value)}
                            />
                            <Tooltip
                                content={({ active, payload, label }) => {
                                    if (!active || !payload) return null

                                    return (
                                        <div style={{
                                            backgroundColor: 'white',
                                            padding: '10px',
                                            border: '1px solid #ccc',
                                            borderRadius: '8px',
                                            boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
                                        }}>
                                            <Stack gap={0} miw={200}>
                                                <Text fw={500} size="sm">{label}</Text>
                                                {payload.map((entry, index) => (
                                                    <Group key={`item-${index}`} justify="space-between">
                                                        <Group gap={0}>
                                                            <div style={{
                                                                width: '5px',
                                                                height: '15px',
                                                                backgroundColor: entry.color,
                                                                marginRight: '10px',
                                                                borderRadius: '2px'
                                                            }} />
                                                            <Text size="sm">
                                                                {chartConfig[entry.name as keyof typeof chartConfig].label}:
                                                            </Text>
                                                        </Group>
                                                        <Text size="sm" fw={500}>
                                                            {AEDformatter.format(entry.value as number)}
                                                        </Text>
                                                    </Group>
                                                ))}
                                            </Stack>
                                        </div>
                                    )
                                }}
                                cursor={{ fill: 'rgba(0, 0, 0, 0.1)' }}
                            />
                            <Bar
                                dataKey="Receivables"
                                fill="var(--mantine-color-teal-6)"
                                radius={[6, 6, 0, 0]}
                                barSize={30}
                            />
                            <Bar
                                dataKey="Payables"
                                fill="var(--mantine-color-red-6)"
                                radius={[6, 6, 0, 0]}
                                barSize={30}
                            />
                        </BarChart>
                    </ChartContainer>
                </Box>
            </Stack>
        </Paper>
    )
}