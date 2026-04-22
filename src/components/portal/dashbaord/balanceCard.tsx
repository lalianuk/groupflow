import { Flex, Group, Loader, Paper, Stack, Text } from "@mantine/core"
import { useEffect, useMemo, useRef, useState } from "react"
import { getTransactionList } from "@/lib/IO"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import { hasViewAccess } from "@/lib/auth/authorization"
import { Area, AreaChart, YAxis } from "recharts"
import { ChartContainer } from "@/components/ui/chart"
import { dataStore } from "@/redux/dataSlice"
import { calculateAccountBalance } from "@/lib/utils"
import { currencyTypes } from "@/lib/interface"
import { numberFormatter } from "@/lib/utils"

export default function BalanceCard(props: {
    account: string
    title: string
    type: 'statements' | 'ledgers'
    currency: currencyTypes
}) {

    const dispatch = useDispatch()
    const accounts = useSelector((state: RootState) => state.data.accounts)

    const [balance, setBalance] = useState(0)
    const [latest, setLatest] = useState('')
    const [chartData, setChartData] = useState<{date: string, Balance: number}[]>([])

    const isFetching = useRef(false)

    const canView = useMemo(() => hasViewAccess(
        props.type, props.account
    ), [props.account, props.type])

    useEffect(() => {
        if (!canView || isFetching.current) return
        const currentAccount = accounts[props.account]
        if (!currentAccount || !currentAccount.didFetch) {
            isFetching.current = true
            getTransactionList(props.type, props.account).then((data) => {
                if (!data || data.length === 0) {
                    isFetching.current = false
                    return
                }

                const calculatedData = calculateAccountBalance(data, props.account, props.currency)
                dispatch(dataStore.setAccountData({
                    account: props.account,
                    data: calculatedData,
                }))
                isFetching.current = false
            }).catch(() => {
                isFetching.current = false
            })
        }
    }, [canView, props.account, props.type, props.currency, dispatch, accounts])

    useEffect(() => {
        if (!canView) return
        const currentAccount = accounts[props.account]
        if (currentAccount?.data) {
            updateLocalState(currentAccount.data)
        }
    }, [canView, props.account, accounts])

    const updateLocalState = (data: any[]) => {
        if (!data.length) return

        const finalBalance = data[data.length - 1]?.balance
        setLatest(new Date(data[data.length - 1]?.date).toISOString().split('T')[0])
        setBalance(finalBalance)

        const sixMonthsAgo = new Date()
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
        const filteredData = data.filter(row => new Date(row.date) >= sixMonthsAgo)
        const weeklyData = filteredData.reduce((acc: any, row: any) => {
            const weekStart = new Date(row.date)
            weekStart.setDate(weekStart.getDate() - weekStart.getDay())
            const weekKey = weekStart.toISOString().split('T')[0]

            if (!acc[weekKey]) {
                acc[weekKey] = { date: weekStart, balance: 0 }
            }
            acc[weekKey].balance = row.balance

            return acc
        }, {})
        const chartData = Object.values(weeklyData).sort((a: any, b: any) => a.date - b.date)
        setChartData(chartData.map((row: any) => {
            return {
                date: row.date.toISOString().split('T')[0],
                Balance: row.balance
            }
        }))
    }

    const chartConfig = {
        Balance: {
            label: "Balance",
            color: "var(--mantine-color-indigo-4)"
        }
    }

    if (!canView) {
        return null
    }

    if (!accounts[props.account]?.didFetch) {
        return (
            <Flex justify="center" align="center" style={{height: '100vh'}} mah='100px'>
                <Loader color="indigo" size="lg" type="bars" />
            </Flex>
        )
    }

    return (
        <Paper h={120} withBorder radius='md' style={{overflow: 'hidden'}}>
            <Stack h='100%' gap={0} justify="space-between">
                <Stack gap={0} p='sm' h='50px'>
                    <Group w='100%' justify="space-between">
                        <Text size="sm" fw={500}>
                            {props.title}
                        </Text>
                        <Text fw={500}>
                            {numberFormatter(balance, props.currency)}
                        </Text>
                    </Group>
                    <Group w='100%' gap={5}>
                        <Text size="xs">As of</Text>
                        <Text size='xs'>{latest}</Text>
                    </Group>
                </Stack>
                <ChartContainer
                    config={chartConfig}
                    className={`h-[60px] w-full`}
                    style={{minWidth: '10px'}}
                >
                    <AreaChart
                        data={chartData}
                        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
                        height={60}
                    >
                        <defs>
                            <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="var(--mantine-color-indigo-4)" stopOpacity={0.8}/>
                                <stop offset="10%" stopColor="var(--mantine-color-indigo-4)" stopOpacity={0.6}/>
                                <stop offset="95%" stopColor="var(--mantine-color-indigo-4)" stopOpacity={0.2}/>
                            </linearGradient>
                        </defs>
                        <YAxis
                            domain={['auto', 'auto']}
                            scale="linear"
                            hide
                        />
                        <Area
                            dataKey="Balance"
                            type='basis'
                            fill="url(#balanceGradient)"
                            stroke="var(--mantine-color-indigo-4)"
                            animationDuration={1000}
                            animationBegin={100}
                            strokeWidth={2}
                            baseLine={8}
                            width={100}
                        />
                    </AreaChart>
                </ChartContainer>
            </Stack>
        </Paper>
    )
}

