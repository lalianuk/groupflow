import { useMemo, useState, useEffect } from 'react'
import { rem } from '@mantine/core'
import { IconSearch, IconCalendar } from '@tabler/icons-react'
import { currencyFormatter } from '@/lib/utils'
import { currencyTypes } from '@/lib/interface'
import { Calendar, Receipt, Building2, Folder } from 'lucide-react'
import { Th } from '@/components/ui/table'
import classes from '@/styles/table.module.css'
import { DateInput } from '@mantine/dates'
import { ChartWithRelations } from '@/components/ui/ChartTableRow'
import { useDrawer } from '../shell/drawerStack'
import InvoiceView from '../invoice/invoiceView'
import {
    Stack, Group, Text, Table, TextInput, Select,
    Paper, Box, Pagination
} from '@mantine/core'

const formatter = currencyFormatter(currencyTypes.AED)

interface Props {
    accountData: ChartWithRelations
    period?: {
        label: string
        start: Date
        end: Date
    }
    isBalanceSheet?: boolean
}

export default function ReportLedgerView({ accountData, period, isBalanceSheet = false }: Props) {

    const { pushDrawer } = useDrawer()
    const [searchValue, setSearchValue] = useState('')
    const [sortBy, setSortBy] = useState<'date' | 'amount' | 'description'>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(true)
    const [sourceFilter, setSourceFilter] = useState<string>('')
    const [currentPage, setCurrentPage] = useState(1)
    const [itemsPerPage] = useState(25)
    const [dateFrom, setDateFrom] = useState<Date | null>(null)
    const [dateTo, setDateTo] = useState<Date | null>(null)

    useEffect(() => {
        if (period) {
            setDateFrom(period.start)
            setDateTo(period.end)
        }
    }, [period])

    const filteredTransactions = useMemo(() => {
        if (!accountData.transactions) return []
        let filtered = [...accountData.transactions]

        if (searchValue) {
            const query = searchValue.toLowerCase()
            filtered = filtered.filter(transaction =>
                transaction.description.toLowerCase().includes(query) ||
                transaction.id.toLowerCase().includes(query)
            )
        }

        if (sourceFilter) {
            filtered = filtered.filter(transaction => transaction.source === sourceFilter)
        }

        if (dateFrom && !isBalanceSheet) {
            filtered = filtered.filter(transaction => {
                const transactionDate = new Date(transaction.date)
                return transactionDate >= dateFrom
            })
        }

        if (dateTo) {
            filtered = filtered.filter(transaction => {
                const transactionDate = new Date(transaction.date)
                const endOfDay = new Date(dateTo)
                endOfDay.setHours(23, 59, 59, 999)
                return transactionDate <= endOfDay
            })
        }

        const sorted = filtered.sort((a, b) => {
            let aVal: any = a[sortBy]
            let bVal: any = b[sortBy]

            if (sortBy === 'date') {
                aVal = new Date(aVal).getTime()
                bVal = new Date(bVal).getTime()
            }

            if (reverseSortDirection) {
                return bVal > aVal ? 1 : -1
            }
            return aVal > bVal ? 1 : -1
        })

        return sorted
    }, [
        accountData.transactions, searchValue, sourceFilter, sortBy, reverseSortDirection, dateFrom, dateTo, isBalanceSheet
    ])

    const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage)
    const paginatedTransactions = filteredTransactions.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    const handleSort = (field: 'date' | 'amount' | 'description') => {
        const reversed = field === sortBy ? !reverseSortDirection : false
        setReverseSortDirection(reversed)
        setSortBy(field)
    }

    const handleTransactionClick = (transaction: any) => {
        if (transaction.source === 'invoice') {
            const invoiceId = transaction.id.split('_')[0]
            pushDrawer({
                content: <InvoiceView invoiceId={invoiceId} />
            })
        }
    }

    const filteredAmount = filteredTransactions.reduce((sum, t) => sum + t.amount, 0)

    return (
        <Stack gap="md" p="md" miw={600} justify="space-between" h="100%">
            <Stack gap="md">
                <Box>
                    <Group justify="space-between" align="center" mb="sm">
                        <Group gap="xs">
                            <Receipt size={20} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>
                                {accountData.code} - {accountData.name}
                            </Text>
                            {period && (
                                <Text size="sm" c="dimmed">
                                    ({period.label})
                                </Text>
                            )}
                        </Group>
                        <Box ta="right">
                            <Text size="md" fw={600} c="blue">
                                {formatter.format(filteredAmount)}
                            </Text>
                            <Text size="xs" c="dimmed">
                                {filteredTransactions.length} transaction{filteredTransactions.length !== 1 ? 's' : ''}
                                {filteredTransactions.length !== accountData.transactions?.length && (
                                    ` of ${accountData.transactions?.length}`
                                )}
                            </Text>
                        </Box>
                    </Group>

                    <Group gap="sm" mb="sm">
                        <TextInput
                            placeholder="Search transactions..."
                            value={searchValue}
                            onChange={(event) => setSearchValue(event.currentTarget.value)}
                            leftSection={<IconSearch style={{ width: rem(14), height: rem(14) }} />}
                            size="xs"
                            style={{ flex: 1 }}
                            radius="md"
                        />
                        <Select
                            placeholder="All sources"
                            data={[
                                { value: '', label: 'All sources' },
                                { value: 'invoice', label: 'Invoices' },
                                { value: 'ledger', label: 'Ledger entries' },
                                { value: 'statement', label: 'Bank statements' },
                                { value: 'inventory', label: 'Tank inventory' }
                            ]}
                            value={sourceFilter}
                            onChange={(value) => setSourceFilter(value || '')}
                            size="xs"
                            clearable
                            style={{ minWidth: 140 }}
                            radius="md"
                        />
                    </Group>

                    <Group gap="sm" mb="sm">
                        <DateInput
                            label="From Date"
                            placeholder="Select start date"
                            value={dateFrom}
                            onChange={setDateFrom}
                            leftSection={<IconCalendar style={{ width: rem(14), height: rem(14) }} />}
                            size="xs"
                            clearable
                            radius="md"
                        />
                        <DateInput
                            label="To Date"
                            placeholder="Select end date"
                            value={dateTo}
                            onChange={setDateTo}
                            leftSection={<IconCalendar style={{ width: rem(14), height: rem(14) }} />}
                            size="xs"
                            clearable
                            radius="md"
                        />
                    </Group>
                </Box>
                <Paper withBorder radius="md" p={0}>
                    <Table.ScrollContainer minWidth={550} type="native">
                        <Table miw={550} layout="auto">
                            <Table.Thead>
                                <Table.Tr>
                                    <Th
                                        sorted={sortBy === 'date'}
                                        reversed={reverseSortDirection}
                                        onSort={() => handleSort('date')}
                                    >
                                        Date
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'description'}
                                        reversed={reverseSortDirection}
                                        onSort={() => handleSort('description')}
                                    >
                                        Description
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'amount'}
                                        reversed={reverseSortDirection}
                                        onSort={() => handleSort('amount')}
                                    >
                                        Amount
                                    </Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {paginatedTransactions.length === 0 ? (
                                    <Table.Tr>
                                        <Table.Td colSpan={5}>
                                            <Text ta="center" py="md" c="dimmed" size="sm">
                                                No transactions found
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                ) : (
                                    paginatedTransactions.map((transaction) => (
                                        <Table.Tr
                                            key={transaction.id}
                                            className={classes.row}
                                            onClick={() => handleTransactionClick(transaction)}
                                            style={{ cursor: transaction.source === 'invoice' || transaction.source === 'inventory' ? 'pointer' : 'default' }}
                                        >
                                            <Table.Td>
                                                <Group gap={4} wrap="nowrap">
                                                    <Calendar size={12} className="text-muted-foreground" />
                                                    <Text size="xs" style={{ whiteSpace: 'nowrap' }}>
                                                        {new Date(transaction.date).toISOString().split('T')[0]}
                                                    </Text>
                                                </Group>
                                            </Table.Td>
                                            <Table.Td>
                                                <Box>
                                            <Text size="xs" style={{ maxWidth: 200 }} truncate>
                                                {transaction.description}
                                            </Text>
                                                </Box>
                                            </Table.Td>
                                            <Table.Td style={{ textAlign: 'right' }}>
                                                <Text
                                                    size="xs"
                                                    fw={500}
                                                >
                                                    {formatter.format(transaction.amount)}
                                                </Text>
                                            </Table.Td>
                                        </Table.Tr>
                                    ))
                                )}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>

                    {filteredTransactions.length > 0 && (
                        <Box p="xs" style={{ backgroundColor: 'var(--mantine-color-gray-0)', borderTop: '1px solid var(--mantine-color-gray-2)' }}>
                            <Group justify="space-between">
                                <Text size="xs" fw={500}>
                                    Total ({filteredTransactions.length} transaction{filteredTransactions.length !== 1 ? 's' : ''})
                                </Text>
                                <Text size="xs" fw={600} ff="monospace">
                                    {formatter.format(filteredAmount)}
                                </Text>
                            </Group>
                        </Box>
                    )}
                </Paper>
            </Stack>

            {totalPages > 1 && (
                <Group justify="center">
                    <Pagination
                        value={currentPage}
                        onChange={setCurrentPage}
                        total={totalPages}
                        size="sm"
                        radius="md"
                        color="indigo"
                    />
                </Group>
            )}
        </Stack>
    )
}