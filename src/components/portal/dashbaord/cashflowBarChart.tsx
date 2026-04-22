import { useState, useMemo, useEffect } from 'react'
import { Select } from '@mantine/core'
import { TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts'
import { Paper, Stack, Group, Text, Box } from '@mantine/core'
import { ChartContainer } from '@/components/ui/chart'
import { numberFormatter } from '@/lib/utils'
import { RootState } from '@/redux/store'
import { useDispatch, useSelector } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import {
    addDays, addWeeks, addMonths, format,
    isWithinInterval, startOfWeek, startOfMonth
} from 'date-fns'
import { invoiceStatusTypes, invoiceStruct } from '@/lib/interface'
import { getInvoiceList, getPaymentList } from '@/lib/IO'

const timeRanges = [
    { value: '7', label: 'Next Week' },
    { value: '30', label: 'Next Month' },
    { value: '180', label: 'Next 6 Months' }
]

export default function CashflowBreakdownChart() {

    const dispatch = useDispatch()

    const [selectedRange, setSelectedRange] = useState('7')
    const [invoices, setInvoices] = useState<invoiceStruct[]>([])

    const payments = useSelector((state: RootState) => state.data.payments)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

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
        const startDate = new Date()
        let dateRange: Date[]

        if (selectedRange === '7') {
            dateRange = Array.from({ length: 7 }, (_, i) => addDays(startDate, i))
        } else if (selectedRange === '30') {
            dateRange = Array.from({ length: 4 }, (_, i) => startOfWeek(addWeeks(startDate, i)))
        } else {
            dateRange = Array.from({ length: 6 }, (_, i) => startOfMonth(addMonths(startDate, i)))
        }

        const cashFlowData = dateRange.map(date => {
            let endDate: Date
            if (selectedRange === '7') {
                endDate = addDays(date, 1)
            } else if (selectedRange === '30') {
                endDate = addWeeks(date, 1)
            } else {
                endDate = addMonths(date, 1)
            }

            let receivables = 0
            let payables = 0

            invoices.forEach(inv => {
                let remainingAmount = inv.amount
                const isWithinRange = isWithinInterval(inv.due, { start: date, end: endDate })

                if (inv.status === invoiceStatusTypes.refund) return
                const paymentPlan = payments.data.filter(p => p.invoice_id === inv.id && p.is_future)

                if (paymentPlan.length > 0) {
                    paymentPlan.forEach(payment => {
                        if (isWithinInterval(payment.date, { start: date, end: endDate })) {
                            if (inv.type === 'sale') {
                                receivables += Math.min(payment.amount, remainingAmount)
                            } else {
                                payables += Math.min(payment.amount, remainingAmount)
                            }
                            remainingAmount -= payment.amount
                        }
                    })
                }

                if (remainingAmount > 0 && isWithinRange) {
                    if (inv.type === 'sale') {
                        receivables += remainingAmount
                    } else {
                        payables += remainingAmount
                    }
                }
            })

            return {
                date: format(
                    date,
                    selectedRange === '7'
                        ? 'yyyy-MM-dd'
                        : selectedRange === '30'
                            ? 'yyyy-MM-dd'
                            : 'yyyy-MM'
                ),
                Receivables: receivables,
                Payables: payables
            }
        })

        return cashFlowData
    }, [invoices, selectedRange, payments])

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
                        <TrendingUp size={18} className="text-muted-foreground" />
                        <Text fw={500}>Cashflow Forecast</Text>
                    </Group>
                    <Select
                        size="xs"
                        radius="md"
                        data={timeRanges}
                        value={selectedRange}
                        onChange={(value) => setSelectedRange(value || '7')}
                        allowDeselect={false}
                    />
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
                                dataKey="date"
                                tickLine={false}
                                axisLine={true}
                                tickMargin={6}
                                fontSize={10}
                                tickFormatter={(value) => {
                                    if (selectedRange === '7') {
                                        return format(new Date(value), 'EEE')
                                    }
                                    if (selectedRange === '30') {
                                        return format(new Date(value), 'dd MMM')
                                    }
                                    return format(new Date(value), 'MMM')
                                }}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                tickMargin={0}
                                fontSize={10}
                                tickFormatter={(value) => numberFormatter(value)}
                            />
                            <Tooltip
                                content={({ active, payload, label }) => {
                                    if (!active || !payload || !payload.length) return null

                                    let title = ''
                                    if (selectedRange === '7') {
                                        title = format(new Date(label), 'EEE, dd MMM')
                                    } else if (selectedRange === '30') {
                                        title = `Week starting ${format(new Date(label), 'dd MMM')}`
                                    } else {
                                        title = format(new Date(label), 'MMMM yyyy')
                                    }

                                    return (
                                        <div style={{
                                            backgroundColor: 'white',
                                            padding: '10px',
                                            border: '1px solid #ccc',
                                            borderRadius: '8px',
                                            boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
                                        }}>
                                            <Stack gap={0} miw={200}>
                                                <Text fw={500} size="sm">{title}</Text>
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
                                                        <Text size="sm" fw={500}>{numberFormatter(entry.value as number)}</Text>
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
                                barSize={selectedRange === '7' ? 30 : 20}
                            />
                            <Bar
                                dataKey="Payables"
                                fill="var(--mantine-color-red-6)"
                                radius={[6, 6, 0, 0]}
                                barSize={selectedRange === '7' ? 30 : 20}
                            />
                        </BarChart>
                    </ChartContainer>
                </Box>
            </Stack>
        </Paper>
    )
}