import { useState, useEffect, useRef, useMemo } from 'react'
import { useForm } from '@mantine/form'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { currencyFormatter } from '@/lib/utils'
import Loading from '@/components/ui/loading'
import { Th } from '@/components/ui/table'
import PaymentView from '../payments/paymentView'
import { useDrawer } from "@/components/portal/shell/drawerStack"
import { DateInput } from "@mantine/dates"
import { IconAlertCircle, IconSearch, IconTrash } from '@tabler/icons-react'
import {
    bankAccountStruct, ledgerStruct, currencyTypes, paymentStruct
} from '@/lib/interface'
import {
    getChartOfAccountsList, getPaymentList,
    reconcileItem, getContactList, getCompanyList
} from '@/lib/IO'
import {
    BarChart3, Save, FileText, Calendar, CreditCard,
    Filter, ChevronDown, ChevronUp
} from 'lucide-react'
import {
    Stack, Group, Text, Select, Button, Box, NumberInput,
    Table, Divider, SegmentedControl, Paper, TextInput,
    rem, Alert, Collapse, ActionIcon, Radio, Badge
} from '@mantine/core'

const formatter = currencyFormatter(currencyTypes.AED)
const PAYMENTS_PER_PAGE = 10

export default function TransactionReconcileForm({ transactions, accountId, type }: {
    transactions: (bankAccountStruct | ledgerStruct)[]
    accountId: string
    type: 'statements' | 'ledgers'
}) {
    const transaction = transactions[0]
    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const fetchingRef = useRef({
        chart: false,
        payments: false,
        contacts: false,
        companies: false
    })

    const chart = useSelector((state: RootState) => state.data.chart)
    const payments = useSelector((state: RootState) => state.data.payments)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)

    const [reconcileMethod, setReconcileMethod] = useState<'chart' | 'payment'>('chart')
    const [sortBy, setSortBy] = useState<keyof paymentStruct | null>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)
    const [search, setSearch] = useState('')
    const [formError, setFormError] = useState<string | null>(null)
    const [paymentAllocations, setPaymentAllocations] = useState<{ [paymentId: string]: number }>({})

    const [filtersExpanded, setFiltersExpanded] = useState(false)
    const [contactFilter, setContactFilter] = useState<string>('')
    const [companyFilter, setCompanyFilter] = useState<string>('')
    const [dateFromFilter, setDateFromFilter] = useState<Date | null>(null)
    const [dateToFilter, setDateToFilter] = useState<Date | null>(null)
    const [amountFromFilter, setAmountFromFilter] = useState<number | string>('')
    const [amountToFilter, setAmountToFilter] = useState<number | string>('')
    const [displayLimit, setDisplayLimit] = useState(PAYMENTS_PER_PAGE)

    useEffect(() => {
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
    }, [chart.didFetch, payments.didFetch, contacts.didFetch, companies.didFetch, dispatch])

    useMemo(() => {
        if (transactions.length > 1) {
            setReconcileMethod('chart')
        }
    }, [transactions.length])

    const totalAllocated = useMemo(() => {
        return Object.values(paymentAllocations).reduce((sum, amount) => sum + amount, 0)
    }, [paymentAllocations])

    useEffect(() => {
        setFormError(null)
    }, [reconcileMethod])

    const transactionDirection = useMemo(() => {
        return transaction.amount >= 0 ? 'incoming' : 'outgoing'
    }, [transaction.amount])

    const categoryOptions = useMemo(() => {
        if (!chart.didFetch) return []
        const groupedData = chart.data.reduce((acc, c) => {
            const category = c.category.charAt(0).toUpperCase() + c.category.slice(1)
            if (!acc[category]) {
                acc[category] = []
            }
            acc[category].push({
                value: c.id,
                label: `${c.code} - ${c.name}`
            })
            return acc
        }, {} as Record<string, Array<{ value: string, label: string }>>)

        return Object.entries(groupedData).map(([group, items]) => ({ group, items }))
    }, [chart])

    const form = useForm({
        initialValues: {
            chart_id: '',
            payment_allocations: {} as Record<string, number>
        },
        validate: {
            chart_id: (value: string) => {
                const currentMethod = transactions.length === 1 ? reconcileMethod : 'chart'
                return currentMethod === 'chart' && !value ? 'Chart account is required' : null
            }
        }
    })

    const handlePaymentAllocation = (paymentId: string, amount: number | string) => {
        const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount
        if (!isNaN(numericAmount)) {
            setPaymentAllocations(prev => ({
                ...prev,
                [paymentId]: numericAmount
            }))
        }
    }

    const clearFilters = () => {
        setContactFilter('')
        setCompanyFilter('')
        setDateFromFilter(null)
        setDateToFilter(null)
        setAmountFromFilter('')
        setAmountToFilter('')
        setSearch('')
        setDisplayLimit(PAYMENTS_PER_PAGE)
    }

    const availablePayments = useMemo(() => {
        let filteredPayments = payments.data.filter(payment => {
            if (payment.is_future) return false
            const paymentDirection = payment.direction
            if (transactionDirection === 'incoming') {
                return paymentDirection === 'pay-in' || paymentDirection === 'refund-in'
            } else {
                return paymentDirection === 'pay-out' || paymentDirection === 'refund-out'
            }
        })

        if (contactFilter) {
            filteredPayments = filteredPayments.filter(payment => payment.contact_id === contactFilter)
        }

        if (companyFilter) {
            filteredPayments = filteredPayments.filter(payment => payment.company_id === companyFilter)
        }

        if (dateFromFilter) {
            filteredPayments = filteredPayments.filter(payment =>
                new Date(payment.date) >= dateFromFilter
            )
        }

        if (dateToFilter) {
            filteredPayments = filteredPayments.filter(payment =>
                new Date(payment.date) <= dateToFilter
            )
        }

        const amountFrom = typeof amountFromFilter === 'string' ? parseFloat(amountFromFilter) : amountFromFilter
        if (amountFrom && !isNaN(amountFrom)) {
            filteredPayments = filteredPayments.filter(payment => Math.abs(payment.amount) >= amountFrom)
        }

        const amountTo = typeof amountToFilter === 'string' ? parseFloat(amountToFilter) : amountToFilter
        if (amountTo && !isNaN(amountTo)) {
            filteredPayments = filteredPayments.filter(payment => Math.abs(payment.amount) <= amountTo)
        }

        const query = search.toLowerCase().trim()
        if (query) {
            filteredPayments = filteredPayments.filter((payment) => {
                return payment.source.toLowerCase().includes(query) ||
                    new Date(payment.date).toISOString().includes(query) ||
                    payment.amount.toString().includes(query)
            })
        }

        if (sortBy) {
            filteredPayments.sort((a, b) => {
                if (sortBy === 'amount') {
                    return reverseSortDirection ? b.amount - a.amount : a.amount - b.amount
                }
                if (sortBy === 'date') {
                    const dateA = new Date(a.date).getTime()
                    const dateB = new Date(b.date).getTime()
                    return reverseSortDirection ? dateB - dateA : dateA - dateB
                }
                return reverseSortDirection
                    ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                    : String(a[sortBy]).localeCompare(String(b[sortBy]))
            })
        }

        return filteredPayments.slice(0, displayLimit)
    }, [
        payments.data,
        transactionDirection,
        contactFilter,
        companyFilter,
        dateFromFilter,
        dateToFilter,
        amountFromFilter,
        amountToFilter,
        search,
        sortBy,
        reverseSortDirection,
        displayLimit
    ])

    const totalFilteredCount = useMemo(() => {
        let count = payments.data.filter(payment => {
            if (payment.is_future) return false

            const paymentDirection = payment.direction
            if (transactionDirection === 'incoming') {
                return paymentDirection === 'pay-in' || paymentDirection === 'refund-in'
            } else {
                return paymentDirection === 'pay-out' || paymentDirection === 'refund-out'
            }
        })

        if (contactFilter) count = count.filter(payment => payment.contact_id === contactFilter)
        if (companyFilter) count = count.filter(payment => payment.company_id === companyFilter)
        if (dateFromFilter) count = count.filter(payment => new Date(payment.date) >= dateFromFilter!)
        if (dateToFilter) count = count.filter(payment => new Date(payment.date) <= dateToFilter!)

        const amountFrom = typeof amountFromFilter === 'string' ? parseFloat(amountFromFilter) : amountFromFilter
        if (amountFrom && !isNaN(amountFrom)) count = count.filter(payment => Math.abs(payment.amount) >= amountFrom)

        const amountTo = typeof amountToFilter === 'string' ? parseFloat(amountToFilter) : amountToFilter
        if (amountTo && !isNaN(amountTo)) count = count.filter(payment => Math.abs(payment.amount) <= amountTo)

        const query = search.toLowerCase().trim()
        if (query) {
            count = count.filter((payment) => {
                return payment.source.toLowerCase().includes(query) ||
                    new Date(payment.date).toISOString().includes(query) ||
                    payment.amount.toString().includes(query)
            })
        }

        return count.length
    }, [
        payments.data,
        transactionDirection,
        contactFilter,
        companyFilter,
        dateFromFilter,
        dateToFilter,
        amountFromFilter,
        amountToFilter,
        search
    ])

    const handleSubmit = (values: { chart_id: string, payment_allocations: Record<string, number> }) => {
        setFormError(null)
        const ids = transactions.map(t => t.id)
        const currentMethod = transactions.length === 1 ? reconcileMethod : 'chart'

        if (currentMethod === 'payment') {
            const expectedTotal = Math.abs(transaction.amount)
            const allocatedTotal = Math.abs(totalAllocated)

            if (Math.abs(allocatedTotal - expectedTotal) > 0.01) {
                setFormError(`Total allocated amount (${formatter.format(allocatedTotal)}) must match the transaction amount (${formatter.format(expectedTotal)})`)
                return
            }
        }

        if (currentMethod === 'chart') {
            dispatch(dataStore.updateTransactionReconciliation({
                accountId,
                transactionId: ids,
                chart_id: values.chart_id
            }))
            dispatch(dataStore.markOptimisticUpdate())
            reconcileItem(type, ids, values.chart_id).catch(() => {
                dispatch(dataStore.updateTransactionReconciliation({
                    accountId,
                    transactionId: ids,
                    chart_id: null
                }))
            })
        } else {
            dispatch(dataStore.updateTransactionReconciliation({
                accountId,
                transactionId: ids,
                payment_allocations: paymentAllocations
            }))
            dispatch(dataStore.markOptimisticUpdate())
            reconcileItem(type, ids, undefined, paymentAllocations).catch(() => {
                dispatch(dataStore.updateTransactionReconciliation({
                    accountId,
                    transactionId: ids,
                    payment_allocations: null
                }))
            })
        }
    }

    if (Object.values(fetchingRef.current).some(fetching => fetching) || categoryOptions.length === 0) {
        return <Loading />
    }

    const isSingleTransaction = transactions.length === 1
    const currentMethod = isSingleTransaction ? reconcileMethod : 'chart'

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <BarChart3 size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {isSingleTransaction ? 'Reconcile Transaction' : `Batch Reconcile (${transactions.length} transactions)`}
                    </Text>
                </Group>
                <Text size="sm" c="dimmed">
                    {isSingleTransaction
                        ? 'Link this transaction to a chart of accounts or payments'
                        : 'Assign all selected transactions to an expense head'
                    }
                </Text>
                {isSingleTransaction && (
                    <Text size="xs" c="dimmed" mt="xs">
                        Transaction Type: {transactionDirection === 'incoming' ? 'Money Received' : 'Money Paid'}
                    </Text>
                )}
            </Box>

            {isSingleTransaction && availablePayments.length > 0 && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <BarChart3 size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Reconciliation Method</Text>
                    </Group>
                    <SegmentedControl
                        value={reconcileMethod}
                        onChange={(value) => setReconcileMethod(value as 'chart' | 'payment')}
                        data={[
                            { label: 'Chart Assignment', value: 'chart' },
                            { label: 'Payment Allocation', value: 'payment' }
                        ]}
                        fullWidth
                        radius="md"
                    />
                </Box>
            )}

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <FileText size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>
                        {isSingleTransaction ? 'Transaction Details' : `Selected Transactions (${transactions.length})`}
                    </Text>
                </Group>

                {isSingleTransaction ? (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Date:</Text>
                            <Text size="sm">{new Date(transaction.date).toISOString().split("T")[0]}</Text>
                        </Group>

                        <Group gap="xs" align="flex-start">
                            <FileText size={16} className="text-muted-foreground mt-1" />
                            <Text size="sm" fw={500} w={100}>Description:</Text>
                            <Text size="sm" style={{ flex: 1 }}>{transaction.description}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Text size="sm" fw={500} w={100}>Amount:</Text>
                            <Text size="sm" fw={600}>{formatter.format(transaction.amount)}</Text>
                        </Group>
                    </Stack>
                ) : (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Text size="sm" fw={500} w={100}>Total Amount:</Text>
                            <Text size="sm" fw={600}>
                                {formatter.format(transactions.reduce((sum, t) => sum + t.amount, 0))}
                            </Text>
                        </Group>
                        <Text size="sm" c="dimmed">
                            {transactions.length} transactions selected
                        </Text>
                        <Stack gap="xs" mt="sm">
                            {transactions.slice(0, 3).map(t => (
                                <Text key={t.id} size="xs" c="dimmed">
                                    • {new Date(t.date).toISOString().split("T")[0]} - {formatter.format(t.amount)}
                                </Text>
                            ))}
                            {transactions.length > 3 && (
                                <Text size="xs" c="dimmed">... and {transactions.length - 3} more</Text>
                            )}
                        </Stack>
                    </Stack>
                )}
            </Box>

            <form onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    {formError && (
                        <Alert icon={<IconAlertCircle size="1rem" />} title="Error" color="red">
                            {formError}
                        </Alert>
                    )}

                    {currentMethod === 'chart' && (
                        <Box
                            className="bg-white rounded-lg p-4"
                            style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                        >
                            <Group gap="xs" mb="md">
                                <BarChart3 size={18} className="text-muted-foreground" />
                                <Text size="lg" fw={600}>Chart Assignment</Text>
                            </Group>

                            <Select
                                label="Chart of Accounts"
                                placeholder="Select an account"
                                data={categoryOptions}
                                searchable
                                radius="md"
                                allowDeselect={false}
                                {...form.getInputProps('chart_id')}
                            />
                        </Box>
                    )}

                    {currentMethod === 'payment' && isSingleTransaction && (
                        <Box
                            className="bg-white rounded-lg p-4"
                            style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                        >
                            <Group gap="xs" mb="md">
                                <CreditCard size={18} className="text-muted-foreground" />
                                <Text size="lg" fw={600}>Payment Allocation</Text>
                            </Group>

                            <Box mb="md">
                                <Group justify="space-between" mb="sm">
                                    <Group gap="xs">
                                        <Filter size={16} className="text-muted-foreground" />
                                        <Text size="sm" fw={500}>Filters</Text>
                                        <Text size="xs" c="dimmed">
                                            ({totalFilteredCount} payments found)
                                        </Text>
                                    </Group>
                                    <Group gap="xs">
                                        <Button size="xs" variant="subtle" onClick={clearFilters}>
                                            Clear All
                                        </Button>
                                        <ActionIcon
                                            variant="subtle"
                                            size="sm"
                                            onClick={() => setFiltersExpanded(!filtersExpanded)}
                                        >
                                            {filtersExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                        </ActionIcon>
                                    </Group>
                                </Group>

                                <Collapse in={filtersExpanded}>
                                    <Stack gap="sm">
                                        <Group grow>
                                            <Select
                                                label="Contact"
                                                placeholder="Filter by contact"
                                                data={[
                                                    { value: '', label: 'All Contacts' },
                                                    ...contacts.data.map(contact => ({
                                                        value: contact.id,
                                                        label: contact.name
                                                    }))
                                                ]}
                                                value={contactFilter}
                                                onChange={(value) => setContactFilter(value || '')}
                                                searchable
                                                clearable
                                                size="xs"
                                                radius="md"
                                            />
                                            <Select
                                                label="Company"
                                                placeholder="Filter by company"
                                                data={[
                                                    { value: '', label: 'All Companies' },
                                                    ...companies.data.map(company => ({
                                                        value: company.id!,
                                                        label: company.name
                                                    }))
                                                ]}
                                                value={companyFilter}
                                                onChange={(value) => setCompanyFilter(value || '')}
                                                searchable
                                                clearable
                                                size="xs"
                                                radius="md"
                                            />
                                        </Group>
                                        <Group grow>
                                            <DateInput
                                                label="Date From"
                                                placeholder="Start date"
                                                value={dateFromFilter}
                                                onChange={setDateFromFilter}
                                                size="xs"
                                                radius="md"
                                                clearable
                                            />
                                            <DateInput
                                                label="Date To"
                                                placeholder="End date"
                                                value={dateToFilter}
                                                onChange={setDateToFilter}
                                                size="xs"
                                                radius="md"
                                                clearable
                                            />
                                        </Group>
                                        <Group grow>
                                            <NumberInput
                                                label="Amount From"
                                                placeholder="Min amount"
                                                value={amountFromFilter}
                                                onChange={setAmountFromFilter}
                                                prefix="AED "
                                                thousandSeparator=","
                                                decimalScale={2}
                                                size="xs"
                                                radius="md"
                                            />
                                            <NumberInput
                                                label="Amount To"
                                                placeholder="Max amount"
                                                value={amountToFilter}
                                                onChange={setAmountToFilter}
                                                prefix="AED "
                                                thousandSeparator=","
                                                decimalScale={2}
                                                size="xs"
                                                radius="md"
                                            />
                                        </Group>
                                    </Stack>
                                </Collapse>
                            </Box>

                            <TextInput
                                placeholder="Search payments..."
                                leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                                value={search}
                                onChange={(e) => setSearch(e.currentTarget.value)}
                                size="xs"
                                mb="sm"
                                radius="md"
                            />

                            <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                                <Table stickyHeader stickyHeaderOffset={0} highlightOnHover>
                                    <Table.Thead>
                                        <Table.Tr>
                                            <Table.Th>
                                                <Text size="sm" fw={500}>Type</Text>
                                            </Table.Th>
                                            <Th
                                                sorted={sortBy === 'date'}
                                                reversed={reverseSortDirection}
                                                onSort={() => {
                                                    setSortBy('date')
                                                    setReverseSortDirection(!reverseSortDirection)
                                                }}
                                            >
                                                Date
                                            </Th>
                                            <Table.Th>
                                                <Text size="sm" fw={500}>Description</Text>
                                            </Table.Th>
                                            <Th
                                                sorted={sortBy === 'amount'}
                                                reversed={reverseSortDirection}
                                                onSort={() => {
                                                    setSortBy('amount')
                                                    setReverseSortDirection(!reverseSortDirection)
                                                }}
                                            >
                                                Amount
                                            </Th>
                                            <Table.Th>
                                                <Text size="sm" fw={500}>Allocate</Text>
                                            </Table.Th>
                                        </Table.Tr>
                                    </Table.Thead>
                                    <Table.Tbody>
                                        {availablePayments.map((payment) => {
                                            const allocatedAmount = paymentAllocations[payment.id] || 0
                                            const isOverAllocated = Math.abs(allocatedAmount) > Math.abs(payment.amount)
                                            return (
                                                <Table.Tr
                                                    key={payment.id}
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => pushDrawer({
                                                        content: <PaymentView paymentId={payment.id} />
                                                    })}
                                                >
                                                    <Table.Td>
                                                        <Badge
                                                            variant="outline"
                                                            radius="sm"
                                                            color={
                                                                payment.direction === 'pay-in' || payment.direction === 'refund-in'
                                                                    ? 'green'
                                                                    : 'red'
                                                            }
                                                        >
                                                            {payment.direction === 'pay-in' || payment.direction === 'refund-in' ? 'CR' : 'DB'}
                                                        </Badge>
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <Text size="sm" miw={100}>
                                                            {new Date(payment.date).toISOString().split("T")[0]}
                                                        </Text>
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <Text size="sm" truncate maw={150}>{payment.source}</Text>
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <Text size="sm" miw={120}>
                                                            {formatter.format(Math.abs(payment.amount)).split("AED")[1]}
                                                        </Text>
                                                    </Table.Td>
                                                    <Table.Td onClick={(e) => e.stopPropagation()}>
                                                        <Stack gap={4}>
                                                            <NumberInput
                                                                placeholder="Amount"
                                                                min={0}
                                                                size="xs"
                                                                radius="md"
                                                                value={Math.abs(allocatedAmount)}
                                                                onChange={(value) => {
                                                                    const numValue = typeof value === 'string' ? parseFloat(value) : value || 0
                                                                    const signedValue = payment.amount >= 0 ? numValue : -numValue
                                                                    handlePaymentAllocation(payment.id, signedValue)
                                                                }}
                                                                prefix="AED "
                                                                thousandSeparator=","
                                                                decimalScale={2}
                                                            />
                                                            {isOverAllocated && (
                                                                <Text size="xs" c="orange">
                                                                    Warning: This exceeds the payment amount
                                                                </Text>
                                                            )}
                                                        </Stack>
                                                    </Table.Td>
                                                </Table.Tr>
                                            )
                                        })}
                                    </Table.Tbody>
                                    <Table.Tfoot>
                                        <Table.Tr style={{ backgroundColor: 'var(--mantine-color-gray-0)' }}>
                                            <Table.Td colSpan={4}>
                                                <Group justify="space-between">
                                                    <Text size="sm" fw={600}>
                                                        Total Allocated
                                                    </Text>
                                                    <Stack gap={2}>
                                                        <Text size="sm" fw={600}>
                                                            {formatter.format(Math.abs(totalAllocated))}
                                                        </Text>
                                                        <Text size="xs" c="dimmed">
                                                            Remaining: {formatter.format(Math.abs(transaction.amount) - Math.abs(totalAllocated))}
                                                        </Text>
                                                    </Stack>
                                                </Group>
                                            </Table.Td>
                                        </Table.Tr>
                                    </Table.Tfoot>
                                </Table>
                            </Box>

                            {displayLimit < totalFilteredCount && (
                                <Group justify="center" mt="md">
                                    <Button
                                        variant="subtle"
                                        size="sm"
                                        onClick={() => setDisplayLimit(prev => prev + PAYMENTS_PER_PAGE)}
                                    >
                                        Load More ({totalFilteredCount - displayLimit} remaining)
                                    </Button>
                                </Group>
                            )}

                            {totalAllocated > 0 && (
                                <Paper mt="md" p="md" withBorder>
                                    <Group justify="space-between">
                                        <Text size="sm" fw={600}>Total Allocated:</Text>
                                        <Text size="sm" fw={600}>{formatter.format(Math.abs(totalAllocated))}</Text>
                                    </Group>
                                    <Group justify="space-between">
                                        <Text size="sm">Transaction Amount:</Text>
                                        <Text size="sm">{formatter.format(Math.abs(transaction.amount))}</Text>
                                    </Group>
                                    <Divider my="xs" />
                                    <Group justify="space-between">
                                        <Text size="sm" fw={600}>Difference:</Text>
                                        <Text size="sm" fw={600}>
                                            {formatter.format(Math.abs(totalAllocated) - Math.abs(transaction.amount))}
                                        </Text>
                                    </Group>
                                </Paper>
                            )}
                        </Box>
                    )}

                    <Group justify="flex-end">
                        <Button
                            type="submit"
                            radius="md"
                            leftSection={<Save size={16} />}
                            variant="outline"
                            color="indigo"
                        >
                            {isSingleTransaction ? 'Reconcile Transaction' : `Reconcile All (${transactions.length})`}
                        </Button>
                    </Group>
                </Stack>
            </form>
        </Stack>
    )
}