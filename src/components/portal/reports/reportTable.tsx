import { useState, useMemo, useRef, useEffect } from 'react'
import { IconSearch, IconCalendar } from '@tabler/icons-react'
import { rem } from '@mantine/core'
import classes from '@/styles/table.module.css'
import { Building2, Folder } from 'lucide-react'
import { balanceSheetDataStruct, plDataStruct } from '@/lib/interface'
import { DatePickerInput } from '@mantine/dates'
import Loading from '@/components/ui/loading'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { getReportPeriod } from '@/lib/utils'
import { getBalanceSheet, getCompanyList, getProfitLoss, getProjectList } from '@/lib/IO'
import { dataStore } from '@/redux/dataSlice'
import ReportLedgerView from './reportLedgerView'
import { useDrawer } from '../shell/drawerStack'
import { organizeAccountsHierarchically } from '@/hooks/useAccountHierarchy'
import { ChartTable, ChartTableSection } from '@/components/ui/ChartTable'
import { ChartWithRelations } from '@/components/ui/ChartTableRow'
import {
    Stack, Group, Text, Select, TextInput, Table
} from '@mantine/core'

const formatter = {
    format: (value: number) => {
        const baseFormatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'AED',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })

        if (value < 0) {
            return `(${baseFormatter.format(Math.abs(value))})`
        }
        if (value === 0) {
            return '-'
        }
        return baseFormatter.format(value)
    }
}

const periodOptions = [
    { value: 'this-year', label: 'This Year' },
    { value: 'last-3-months', label: 'Last 3 Months' },
    { value: 'last-6-months', label: 'Last 6 Months' },
    { value: 'last-4-quarters', label: 'Last 4 Quarters' },
    { value: 'last-2-years', label: 'Last 2 Years' },
    { value: 'custom', label: 'Custom Range' }
]

const defaultPeriod = 'last-4-quarters'

export default function ReportTable({ isProfitLoss }: { isProfitLoss: boolean }) {

    const { pushDrawer } = useDrawer()

    const dispatch = useDispatch()
    const fetchingRef = useRef({
        companies: false,
        projects: false,
        reports: false
    })
    const didLoad = useRef(false)

    const [companyFilter, setCompanyFilter] = useState<string>('')
    const [projectFilter, setProjectFilter] = useState<string>('')
    const [searchValue, setSearchValue] = useState('')
    const [selectedPeriod, setSelectedPeriod] = useState(defaultPeriod)
    const [customDateRange, setCustomDateRange] = useState<[Date | null, Date | null]>([null, null])
    const [expandedRows, setExpandedRows] = useState(new Set<string>())

    const projects = useSelector((state: RootState) => state.data.projects)
    const companies = useSelector((state: RootState) => state.data.companies)
    const PL = useSelector((state: RootState) => state.data.profitLoss)
    const BS = useSelector((state: RootState) => state.data.balanceSheet)

    const dataIndex = useMemo(() => {
        if (selectedPeriod === 'custom') {
            return `${customDateRange[0]?.getTime()}:${customDateRange[1]?.getTime()}`
        } else {
            return selectedPeriod
        }
    }, [selectedPeriod, customDateRange])

    const rawData = useMemo(() => {
        const store = isProfitLoss ? PL : BS
        return store[dataIndex]
    }, [isProfitLoss, PL, BS, dataIndex])

    const calculateTotalWithChildren = (account: any): number => {
        let total = account.amount || 0
        if (account.children && account.children.length > 0) {
            total += account.children.reduce((sum: number, child: any) =>
                sum + calculateTotalWithChildren(child), 0
            )
        }
        return total
    }

    const addCalculatedTotals = (accounts: any[]): any[] => {
        return accounts.map(account => ({
            ...account,
            totalWithChildren: calculateTotalWithChildren(account),
            children: account.children ? addCalculatedTotals(account.children) : undefined
        }))
    }

    const handleToggleExpand = (accountId: string) => {
        const newExpanded = new Set(expandedRows)
        if (newExpanded.has(accountId)) {
            newExpanded.delete(accountId)
        } else {
            newExpanded.add(accountId)
        }
        setExpandedRows(newExpanded)
    }

    useEffect(() => {
        if ((rawData && rawData.didFetch) || fetchingRef.current.reports) return
        let periods
        if (selectedPeriod === 'custom' && customDateRange[0] && customDateRange[1]) {
            periods = [{ start: customDateRange[0], end: customDateRange[1] }]
        } else if (selectedPeriod !== 'custom') {
            periods = getReportPeriod(selectedPeriod)
        } else {
            return
        }
        fetchingRef.current.reports = true
        const func = isProfitLoss ? getProfitLoss : getBalanceSheet
        const fetchedData: plDataStruct[] | balanceSheetDataStruct[] = []

        const promises = periods.map(period => func(period.start, period.end).then(data => {
            if (data) {
                fetchedData.push(data as any)
            }
        }))

        Promise.all(promises).then(() => {
            fetchingRef.current.reports = false
            didLoad.current = true
            if (isProfitLoss) {
                dispatch(dataStore.setProfitLoss({
                    data: fetchedData as plDataStruct[],
                    index: dataIndex
                }))
            } else {
                dispatch(dataStore.setBalanceSheet({
                    data: fetchedData as balanceSheetDataStruct[],
                    index: dataIndex
                }))
            }
        })
    }, [dataIndex, isProfitLoss, rawData, selectedPeriod, customDateRange, dispatch])

    useEffect(() => {
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
    }, [companies, projects, dispatch])

    const processedData = useMemo(() => {
        if (!rawData?.data) return null

        let periods
        if (selectedPeriod === 'custom' && customDateRange[0] && customDateRange[1]) {
            periods = [{ start: customDateRange[0], end: customDateRange[1] }]
        } else {
            periods = getReportPeriod(selectedPeriod)
        }

        const periodsWithIndices = periods.map((period, index) => ({
            ...period,
            originalIndex: index,
            label: period.end.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
        }))

        const sortedPeriodsWithData = periodsWithIndices
            .sort((a, b) => a.start.getTime() - b.start.getTime())
            .map(period => ({
                ...period,
                data: rawData.data[period.originalIndex]
            }))

        const filteredPeriods = sortedPeriodsWithData.map(period => {
            const filterTransactions = (accounts: any[]) => {
                return accounts.map(account => {
                    let filteredTransactions = account.transactions

                    if (companyFilter) {
                        filteredTransactions = filteredTransactions.filter((t: any) => t.company_id === companyFilter)
                    }

                    if (projectFilter) {
                        filteredTransactions = filteredTransactions.filter((t: any) => t.project_id === projectFilter)
                    }

                    const filteredAmount = filteredTransactions.reduce((sum: number, t: any) => sum + t.amount, 0)

                    if (searchValue) {
                        const query = searchValue.toLowerCase()
                        const accountMatches = account.name.toLowerCase().includes(query) ||
                                             account.code.toLowerCase().includes(query)
                        const hasMatchingTransactions = filteredTransactions.some((t: any) =>
                            t.description.toLowerCase().includes(query)
                        )

                        if (!accountMatches && !hasMatchingTransactions) {
                            return null
                        }
                    }

                    return {
                        ...account,
                        transactions: filteredTransactions,
                        amount: filteredAmount
                    }
                }).filter(account => account !== null)
            }

            if (isProfitLoss) {
                const plData = period.data as plDataStruct
                const filteredRevenue = filterTransactions(plData.revenue.accounts)
                const filteredExpenses = filterTransactions(plData.expenses.accounts)

                const totalRevenue = filteredRevenue.reduce((sum, account) => sum + account.amount, 0)
                const totalExpenses = filteredExpenses.reduce((sum, account) => sum + account.amount, 0)

                let costOfGoodsSold = plData.expenses.cost_of_goods_sold
                if (companyFilter || projectFilter) {
                    const cogsAccount = plData.expenses.accounts.find(acc => acc.id === 'cogs_account')
                    if (cogsAccount) {
                        let filteredCogsTransactions = cogsAccount.transactions

                        if (companyFilter) {
                            filteredCogsTransactions = filteredCogsTransactions.filter((t: any) => t.company_id === companyFilter)
                        }

                        if (projectFilter) {
                            filteredCogsTransactions = filteredCogsTransactions.filter((t: any) => t.project_id === projectFilter)
                        }

                        costOfGoodsSold = filteredCogsTransactions.reduce((sum: number, t: any) => sum + t.amount, 0)
                    } else {
                        costOfGoodsSold = 0
                    }
                }

                return {
                    ...period,
                    data: {
                        ...plData,
                        revenue: {
                            total: totalRevenue,
                            accounts: filteredRevenue
                        },
                        expenses: {
                            total: totalExpenses + costOfGoodsSold,
                            cost_of_goods_sold: costOfGoodsSold,
                            accounts: filteredExpenses
                        },
                        net_profit: totalRevenue - (totalExpenses + costOfGoodsSold)
                    }
                }
            } else {
                const bsData = period.data as balanceSheetDataStruct
                const filteredAssets = filterTransactions(bsData.assets.accounts)
                const filteredLiabilities = filterTransactions(bsData.liabilities.accounts)
                const filteredEquity = filterTransactions(bsData.equity.accounts)

                const totalAssets = filteredAssets.reduce((sum, account) => sum + account.amount, 0)
                const totalLiabilities = filteredLiabilities.reduce((sum, account) => sum + account.amount, 0)
                const totalEquity = filteredEquity.reduce((sum, account) => sum + account.amount, 0)

                return {
                    ...period,
                    data: {
                        ...bsData,
                        assets: {
                            total: totalAssets,
                            accounts: filteredAssets
                        },
                        liabilities: {
                            total: totalLiabilities,
                            accounts: filteredLiabilities
                        },
                        equity: {
                            total: totalEquity,
                            accounts: filteredEquity
                        }
                    }
                }
            }
        })

        return { periods: filteredPeriods }
    }, [rawData, companyFilter, projectFilter, searchValue, isProfitLoss, selectedPeriod, customDateRange])

    const companyOptions = useMemo(() => companies.data.map(company => ({
        value: company.id,
        label: company.name
    })), [companies.data])

    const projectOptions = useMemo(() => projects.data.map(project => ({
        value: project.id,
        label: `${project.number} - ${project.name}`
    })), [projects.data])

    const periods = processedData?.periods || []

    const getAccountAmountForPeriod = (accountId: string, period: any, useTotal = false) => {
        if (isProfitLoss) {
            const account = period.data.revenue?.accounts?.find((acc: any) => acc.id === accountId) ||
                          period.data.expenses?.accounts?.find((acc: any) => acc.id === accountId)
            return useTotal ? account?.totalWithChildren || account?.amount || 0 : account?.amount || 0
        } else {
            const account = period.data.assets?.accounts?.find((acc: any) => acc.id === accountId) ||
                          period.data.liabilities?.accounts?.find((acc: any) => acc.id === accountId) ||
                          period.data.equity?.accounts?.find((acc: any) => acc.id === accountId)
            return useTotal ? account?.totalWithChildren || account?.amount || 0 : account?.amount || 0
        }
    }

    const getPrimaryAccounts = () => {
        if (!processedData?.periods[0]) return []
        const accounts = isProfitLoss
            ? (processedData.periods[0].data as plDataStruct).revenue.accounts
            : (processedData.periods[0].data as balanceSheetDataStruct).assets.accounts
        return addCalculatedTotals(organizeAccountsHierarchically(accounts))
    }

    const getSecondaryAccounts = () => {
        if (!processedData?.periods[0]) return []
        const accounts = isProfitLoss
            ? (processedData.periods[0].data as plDataStruct).expenses.accounts
            : (processedData.periods[0].data as balanceSheetDataStruct).liabilities.accounts
        return addCalculatedTotals(organizeAccountsHierarchically(accounts))
    }

    const getPrimaryTotal = (period: any) => {
        return isProfitLoss
            ? (period.data as plDataStruct).revenue.total
            : (period.data as balanceSheetDataStruct).assets.total
    }

    const getSecondaryTotal = (period: any) => {
        return isProfitLoss
            ? (period.data as plDataStruct).expenses.total
            : (period.data as balanceSheetDataStruct).liabilities.total
    }

    const getNetTotal = (period: any) => {
        return isProfitLoss
            ? (period.data as plDataStruct).net_profit
            : (period.data as balanceSheetDataStruct).equity.total
    }

    const getEquityAccounts = () => {
        if (!processedData?.periods[0] || isProfitLoss) return []
        const bsData = processedData.periods[0].data as balanceSheetDataStruct
        return addCalculatedTotals(organizeAccountsHierarchically(bsData.equity.accounts))
    }

    const calculateTotalWithChildrenForPeriod = (account: ChartWithRelations, period: any): number => {
        let total = getAccountAmountForPeriod(account.id, period, false)
        if (account.children && account.children.length > 0) {
            total += account.children.reduce((sum: number, child: any) =>
                sum + calculateTotalWithChildrenForPeriod(child, period), 0
            )
        }
        return total
    }

    const collectAllTransactionsFromAccount = (account: ChartWithRelations, period: any): any[] => {
        const periodData = isProfitLoss
            ? (period.data as plDataStruct)
            : (period.data as balanceSheetDataStruct)

        let allTransactions: any[] = []
        const findAccountInData = (accounts: any[], accountId: string): any[] => {
            for (const acc of accounts) {
                if (acc.id === accountId) {
                    return acc.transactions || []
                }
            }
            return []
        }

        if (isProfitLoss) {
            const plData = periodData as plDataStruct
            const revenueTransactions = findAccountInData(plData.revenue?.accounts || [], account.id)
            const expenseTransactions = findAccountInData(plData.expenses?.accounts || [], account.id)
            allTransactions = [...revenueTransactions, ...expenseTransactions]
        } else {
            const bsData = periodData as balanceSheetDataStruct
            const assetTransactions = findAccountInData(bsData.assets?.accounts || [], account.id)
            const liabilityTransactions = findAccountInData(bsData.liabilities?.accounts || [], account.id)
            const equityTransactions = findAccountInData(bsData.equity?.accounts || [], account.id)
            allTransactions = [...assetTransactions, ...liabilityTransactions, ...equityTransactions]
        }

        if (account.children && account.children.length > 0) {
            for (const child of account.children) {
                allTransactions = [...allTransactions, ...collectAllTransactionsFromAccount(child, period)]
            }
        }

        return allTransactions
    }

    const renderPeriodColumns = (account: ChartWithRelations, isChild?: boolean) => (
        <>
            {periods.map((period, index) => {
                const hasChildren = account.children && account.children.length > 0
                let amount: number
                if (hasChildren && !isChild) {
                    amount = calculateTotalWithChildrenForPeriod(account, period)
                } else {
                    amount = getAccountAmountForPeriod(account.id, period, false)
                }

                return (
                    <Table.Td
                        key={index}
                        p='xs'
                        style={{
                            textAlign: 'center',
                            borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none',
                            cursor: 'pointer'
                        }}
                        onClick={() => {
                            const allTransactions = collectAllTransactionsFromAccount(account, period)
                            const accountWithAllTransactions = {
                                ...account,
                                transactions: allTransactions
                            }
                            pushDrawer({
                                content: <ReportLedgerView
                                    accountData={accountWithAllTransactions}
                                    period={period}
                                    isBalanceSheet={!isProfitLoss}
                                />
                            })
                        }}
                        className={classes.row}
                    >
                        <Text
                            size="sm"
                            fw={isChild ? 500 : 600}
                            c={isChild ? 'dark.4' : 'dark'}
                            style={{
                                opacity: isChild ? 0.8 : 1,
                                fontStyle: isChild ? 'italic' : 'normal'
                            }}
                        >
                            {formatter.format(amount)}
                        </Text>
                    </Table.Td>
                )
            })}
        </>
    )

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>

            <button onClick={() => {
                console.log(PL)
            }}>
                Test
            </button>

            <Group justify='space-between'>
                <Group gap="md">
                    <Select
                        label="Period"
                        data={periodOptions}
                        value={selectedPeriod}
                        onChange={(value) => setSelectedPeriod(value || defaultPeriod)}
                        leftSection={<IconCalendar style={{ width: rem(16), height: rem(16) }} />}
                        radius="md"

                    />
                    {selectedPeriod === 'custom' && (
                        <DatePickerInput
                            type="range"
                            label="Custom Date Range"
                            placeholder="Pick dates range"
                            value={customDateRange}
                            onChange={(dates) => setCustomDateRange(dates)}
                            radius="md"
                        />
                    )}
                    <Select
                        label="Company Filter"
                        placeholder="All companies"
                        data={companyOptions}
                        value={companyFilter}
                        onChange={(value) => setCompanyFilter(value || '')}
                        leftSection={<Building2 size={16} />}
                        clearable
                        radius="md"
                    />
                    <Select
                        label="Project Filter"
                        placeholder="All projects"
                        data={projectOptions}
                        value={projectFilter}
                        onChange={(value) => setProjectFilter(value || '')}
                        leftSection={<Folder size={16} />}
                        clearable
                        radius="md"
                    />
                    <TextInput
                        label="Search"
                        placeholder="Search accounts..."
                        value={searchValue}
                        onChange={(event) => setSearchValue(event.currentTarget.value)}
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        radius="md"
                    />
                </Group>
            </Group>

            {(!processedData || Object.values(fetchingRef.current).some(value => value)) && (
                <Loading />
            )}

            {processedData && (
                <ChartTable
                    title={isProfitLoss ? 'Profit & Loss' : 'Balance Sheet'}
                    stickyHeader
                    headerColumns={periods.map((period, index) => (
                        <Table.Th
                            key={index}
                            style={{
                                textAlign: 'center',
                                padding: '12px',
                                borderBottom: '2px solid var(--mantine-color-gray-3)',
                                borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none'
                            }}
                        >
                            <Text size="sm" fw={600} c="dark">
                                {period.label}
                            </Text>
                        </Table.Th>
                    ))}
                >
                    <ChartTableSection
                        title={isProfitLoss ? 'Revenue' : 'Assets'}
                        accounts={getPrimaryAccounts()}
                        renderAdditionalColumns={renderPeriodColumns}
                        expandedRows={expandedRows}
                        onToggleExpand={handleToggleExpand}
                    />

                    <Table.Tr style={{ borderBottom: '1px solid var(--mantine-color-gray-2)', fontWeight: 600 }}>
                        <Table.Td p='xs'>
                            <Text size="sm" fw={700}>
                                Total {isProfitLoss ? 'Revenue' : 'Assets'}
                            </Text>
                        </Table.Td>
                        {periods.map((period, index) => (
                            <Table.Td
                                key={index}
                                p='xs'
                                style={{
                                    textAlign: 'center',
                                    borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none'
                                }}
                            >
                                <Text size="sm" fw={700}>
                                    {formatter.format(getPrimaryTotal(period))}
                                </Text>
                            </Table.Td>
                        ))}
                    </Table.Tr>

                    <ChartTableSection
                        title={isProfitLoss ? 'Expenses' : 'Liabilities'}
                        accounts={getSecondaryAccounts()}
                        renderAdditionalColumns={renderPeriodColumns}
                        expandedRows={expandedRows}
                        onToggleExpand={handleToggleExpand}
                    />

                    {isProfitLoss && processedData.periods.some((p: any) => p.data.expenses.cost_of_goods_sold > 0) && (
                        <Table.Tr style={{
                            borderBottom: '1px solid var(--mantine-color-gray-2)',
                            backgroundColor: 'var(--mantine-color-yellow-0)'
                        }}>
                            <Table.Td p='xs'>
                                <Group gap="md">
                                    <Text size="sm" fw={600}>
                                        COGS
                                    </Text>
                                    <Text size="sm" fw={500}>
                                        Cost of Goods Sold (FIFO)
                                    </Text>
                                    <Text size="xs" c="dimmed">
                                        Calculated from inventory sales
                                    </Text>
                                </Group>
                            </Table.Td>
                            {periods.map((period, index) => (
                                <Table.Td
                                    key={index}
                                    p='xs'
                                    style={{
                                        textAlign: 'center',
                                        borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none'
                                    }}
                                >
                                    <Text size="sm" fw={600}>
                                        {formatter.format((period as any).data.expenses.cost_of_goods_sold || 0)}
                                    </Text>
                                </Table.Td>
                            ))}
                        </Table.Tr>
                    )}

                    <Table.Tr style={{ borderBottom: '1px solid var(--mantine-color-gray-2)', fontWeight: 600 }}>
                        <Table.Td p='xs'>
                            <Text size="sm" fw={700}>
                                Total {isProfitLoss ? 'Expenses' : 'Liabilities'}
                            </Text>
                        </Table.Td>
                        {periods.map((period, index) => (
                            <Table.Td
                                key={index}
                                p='xs'
                                style={{
                                    textAlign: 'center',
                                    borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none'
                                }}
                            >
                                <Text size="sm" fw={700}>
                                    {formatter.format(getSecondaryTotal(period))}
                                </Text>
                            </Table.Td>
                        ))}
                    </Table.Tr>

                    {!isProfitLoss && (
                        <>
                            <ChartTableSection
                                title="Equity"
                                accounts={getEquityAccounts()}
                                renderAdditionalColumns={renderPeriodColumns}
                                expandedRows={expandedRows}
                                onToggleExpand={handleToggleExpand}
                            />
                        </>
                    )}

                    <Table.Tr style={{
                        borderTop: '2px solid var(--mantine-color-gray-3)',
                        backgroundColor: 'var(--mantine-color-gray-0)'
                    }}>
                        <Table.Td p='xs'>
                            <Text fw={700}>
                                {isProfitLoss ? 'Net Profit (Loss)' : 'Total Equity'}
                            </Text>
                        </Table.Td>
                        {periods.map((period, index) => (
                            <Table.Td
                                key={index}
                                p='xs'
                                style={{
                                    textAlign: 'center',
                                    borderLeft: index > 0 ? '1px solid var(--mantine-color-gray-3)' : 'none',
                                    cursor: 'pointer'
                                }}
                                onClick={() => {
                                    if (!isProfitLoss) {
                                        const bsData = period.data as balanceSheetDataStruct
                                        const retainedEarningsAccount = bsData.equity?.accounts?.find(acc => acc.id === 'retained_earnings')
                                        if (retainedEarningsAccount) {
                                            pushDrawer({
                                                content: <ReportLedgerView
                                                    accountData={retainedEarningsAccount}
                                                    period={period}
                                                    isBalanceSheet={true}
                                                />
                                            })
                                        }
                                    } else {
                                        const plData = period.data as plDataStruct
                                        const netProfitAccount = {
                                            id: 'net_profit_calculation',
                                            code: '',
                                            name: 'Net Profit (Loss) Calculation',
                                            transactions: [{
                                                id: 'revenue_total',
                                                date: period.end,
                                                description: `Total Revenue`,
                                                amount: plData.revenue.total,
                                                source: 'ledger' as const
                                            }, {
                                                id: 'expense_total',
                                                date: period.end,
                                                description: `Total Expenses`,
                                                amount: -plData.expenses.total,
                                                source: 'ledger' as const
                                            }]
                                        }
                                        pushDrawer({
                                            content: <ReportLedgerView
                                                accountData={netProfitAccount}
                                                period={period}
                                                isBalanceSheet={false}
                                            />
                                        })
                                    }
                                }}
                                className={classes.row}
                            >
                                <Text fw={700}>
                                    {formatter.format(getNetTotal(period))}
                                </Text>
                            </Table.Td>
                        ))}
                    </Table.Tr>
                </ChartTable>
            )}
        </Stack>
    )
}