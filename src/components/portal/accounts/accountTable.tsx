import { useEffect, useState } from 'react'
import { DateInput } from '@mantine/dates'
import { generateBankStatementPDF } from '@/lib/pdfExport/bankPDF'
import { downloadCSV } from '@/lib/pdfExport/bankCSV'
import { currencyFormatter } from '@/lib/utils'
import classes from '@/styles/table.module.css'
import TransactionImportWithFooter from './statementImport'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import { insertTransaction } from '@/lib/IO'
import { Statement, Ledger } from '@prisma/client'
import { MenuComponent, Th } from '@/components/ui/table'
import { IconChevronDown, IconChevronUp, IconSearch } from '@tabler/icons-react'
import {
    bankAccountStruct, ledgerStruct, currencyTypes, ImportTransaction, AccountType
} from '@/lib/interface'
import {
    Table, Group, Text, TextInput, rem,
    Stack, Paper, Button, Select, Pagination, Collapse
} from '@mantine/core'

interface Props {
    data: bankAccountStruct[] | ledgerStruct[]
    currency: currencyTypes
    add: () => void
    remove: (id: string) => void
    view: (id: string) => void
    edit: (id: string) => void
    transferTransaction: (id: string) => void
    activeAccount: string
    setActiveAccount: (account: string) => void
    availableAccounts: {
        value: string
        label: string
    }[]
    account: string
    canEdit: boolean
    canManageAccounts: boolean
    editAccount: (id: string) => void
    addAccount: () => void
    type: AccountType
    refreshTransactions: () => Promise<void>
}
export default function AccountTable(props: Props) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const [startDate, setStartDate] = useState<Date | null>(null)
    const [endDate, setEndDate] = useState<Date | null>(null)
    const [showExport, setShowExport] = useState(false)

    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<sortByType>(null)
    const [reverseSortDirection, setReverseSortDirection] = useState(false)

    const [itemsPerPage, setItemsPerPage] = useState(10)
    const [currentPage, setCurrentPage] = useState(1)
    const totalPages = Math.ceil(sortedData.length / itemsPerPage)
    const paginatedData = sortedData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )
    useEffect(() => {
        setCurrentPage(1)
    }, [itemsPerPage])

    const setSorting = (field: sortByType) => {
        const reversed = field === sortBy ? !reverseSortDirection : false
        setReverseSortDirection(reversed)
        setSortBy(field)
        setSortedData(sortData(props.data, { sortBy: field, reversed, search }))
    }

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = event.currentTarget
        setSearch(value)
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search: value }))
    }

    useEffect(() => {
        setSortedData(sortData(props.data, { sortBy: 'date', reversed: true, search }))
    }, [props.data, search])

    const handleExport = (type: 'pdf' | 'csv') => {
        if (!startDate || !endDate) return

        const filteredData = props.data.filter(row => {
            const rowDate = new Date(row.date)
            return rowDate >= startDate && rowDate <= endDate
        })

        if (type === 'pdf') {
            const accountInfo = {
                account: props.availableAccounts.find(acc => acc.value === props.activeAccount)?.label || '',
                dateRange: {
                    start: startDate,
                    end: endDate
                }
            }
            const pdf = generateBankStatementPDF(filteredData, props.currency, accountInfo)
            pdf.save(`${props.activeAccount}-${startDate.toISOString().split('T')[0]}-${endDate.toISOString().split('T')[0]}.pdf`)
        } else {
            const csvData = filteredData.map(row => ({
                Date: new Date(row.date).toISOString().split('T')[0],
                Description: row.description,
                Debit: row.amount < 0 ? (-row.amount).toFixed(2) : '',
                Credit: row.amount > 0 ? row.amount.toFixed(2) : '',
                Balance: row.balance.toFixed(2)
            }))
            downloadCSV(csvData, `${props.activeAccount}-${startDate.toISOString().split('T')[0]}-${endDate.toISOString().split('T')[0]}.csv`)
        }
    }

    const importTransactions = () => {
        const currentBalance = props.data.length > 0
            ? props.data[props.data.length - 1].balance
            : 0
        const { content, footer } = TransactionImportWithFooter({
            type: props.type,
            currency: props.currency,
            currentBalance: currentBalance,
            onClose: () => closeDrawer(stack.length),
            onImport: async (data: ImportTransaction[]) => {
                const transactions: (Statement | Ledger)[] = data.map(t => {
                    const baseTransaction = {
                        date: new Date(t.date),
                        description: t.description,
                        amount: t.amount,
                        account_id: props.activeAccount,
                        id: '',
                        project_id: null,
                        chart_id: null,
                        payment_allocations: null
                    }

                    if (props.type === 'ledgers' || props.type === 'emp_ledgers') {
                        return {
                            ...baseTransaction,
                            employee_id: props.type === 'emp_ledgers' ? props.activeAccount : null,
                            payroll_id: null
                        }
                    } else {
                        return baseTransaction
                    }
                })
                await insertTransaction(props.type, transactions, props.activeAccount)
                props.refreshTransactions()
                closeDrawer(stack.length)
            },
        })
        pushDrawer({ content, footer })
    }

    const rows = paginatedData.map((row: any) => (
        <Table.Tr
            key={row.id}
            onClick={() => !row.payroll_id ? props.view(row.id!) : undefined}
            className={!row.payroll_id ? classes.row : ''}
            style={{ cursor: !row.payroll_id ? 'pointer' : 'default' }}
        >
            <Table.Td>
                <Text miw={100} size='sm' fw={400}>
                    {new Date(row.date).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text maw={400} truncate size='sm' fw={400}>{row.description}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(props.currency).format(row.amount)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(props.currency).format(row.balance)}
                </Text>
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                {!row.payroll_id &&
                    <MenuComponent
                        id={row.id!}
                        remove={props.remove}
                        canEdit={props.canEdit}
                        edit={props.edit}
                        transferTransaction={props.transferTransaction}
                        onClick={(e) => e.stopPropagation()}
                    />
                }
            </Table.Td>
        </Table.Tr>
    ))

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
            <Group justify='space-between'>
                <Group>
                    <Select
                        data={props.availableAccounts}
                        value={props.activeAccount}
                        onChange={(newVal) => {
                            if (typeof newVal === 'string') {
                                props.setActiveAccount(newVal)
                            }
                        }}
                        allowDeselect={false}
                        label='Select Account'
                        radius='md'
                        searchable
                    />
                    <TextInput
                        placeholder="Search by any field"
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        value={search}
                        onChange={handleSearchChange}
                        radius='md'
                        label='Search'
                    />
                </Group>
                <Group>
                    <Button
                        variant="outline"
                        color='indigo'
                        onClick={importTransactions}
                        radius='md'
                        mt='1rem'
                        disabled={!props.canEdit}
                    >
                        Import
                    </Button>
                    <Button
                        variant="outline"
                        color='indigo'
                        onClick={() => setShowExport(!showExport)}
                        radius='md'
                        mt='1rem'
                        rightSection={showExport ?
                            <IconChevronUp size='1.2rem' stroke={1.5} />
                            :
                            <IconChevronDown size='1.2rem' stroke={1.5} />
                        }
                    >
                        Export
                    </Button>
                    <Button variant="outline" color='indigo'
                        onClick={() => props.add()}
                        radius='md'
                        mt='1rem'
                        disabled={!props.canEdit}
                    >
                        Add Transaction
                    </Button>
                </Group>
            </Group>

            <Collapse in={showExport}>
                <Paper
                    p="md"
                    my="xs"
                    radius="md"
                    withBorder
                >
                    <Stack gap="sm">
                        <Group grow>
                            <DateInput
                                label="Start Date"
                                value={startDate}
                                onChange={setStartDate}
                                clearable
                                radius="md"
                            />
                            <DateInput
                                label="End Date"
                                value={endDate}
                                onChange={setEndDate}
                                clearable
                                radius="md"
                            />
                        </Group>
                        <Group justify="flex-end">
                            <Button
                                onClick={() => handleExport('pdf')}
                                variant="outline"
                                disabled={!startDate || !endDate}
                                radius="md"
                                color="indigo"
                            >
                                Export PDF
                            </Button>
                            <Button
                                onClick={() => handleExport('csv')}
                                variant="outline"
                                disabled={!startDate || !endDate}
                                radius="md"
                                color="indigo"
                            >
                                Export CSV
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            </Collapse>

            {(!props.data || props.data.length === 0) ?
                <Stack p='xl' maw={1200} mx='auto'>
                    <Text ta='center'>No data</Text>
                </Stack>
            :<>
                <Paper
                    withBorder
                    radius="md"
                    p='lg'
                    w='100%'
                >
                    <Table.ScrollContainer minWidth={850} type="native">
                        <Table
                            horizontalSpacing="md"
                            verticalSpacing={8}
                            miw={850}
                            layout="auto"
                        >
                            <Table.Tbody>
                                <Table.Tr>
                                    <Th
                                        sorted={sortBy === 'date'}
                                        reversed={reverseSortDirection}
                                        onSort={() => setSorting('date')}
                                    >
                                        Date
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'description'}
                                        reversed={reverseSortDirection}
                                        onSort={() => setSorting('description')}
                                    >
                                        Description
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'amount'}
                                        reversed={reverseSortDirection}
                                        onSort={() => setSorting('amount')}
                                    >
                                        Amount
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'balance'}
                                        reversed={reverseSortDirection}
                                        onSort={() => setSorting('balance')}
                                    >
                                        Balance
                                    </Th>
                                </Table.Tr>
                            </Table.Tbody>
                            <Table.Tbody>
                                {rows.length > 0 ? (
                                    rows
                                ) : (
                                    <Table.Tr>
                                        <Table.Td colSpan={Object.keys(props.data[0]).length}>
                                            <Text fw={500} ta="center">
                                                Nothing found
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                )}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                </Paper>
                <Group justify="space-between">
                    <Group>
                        <Select radius='md' size='sm'
                            data={['10', '25', '50', '100']}
                            value={itemsPerPage.toString()}
                            onChange={(value) => setItemsPerPage(Number(value))}
                            label="Transactions per page"
                            allowDeselect={false}
                        />
                        {props.type !== 'emp_ledgers' && props.canManageAccounts &&
                            <Group mt={25} gap="xs">
                                <Button
                                        variant="outline"
                                        color="gray"
                                        size="sm"
                                        onClick={() => props.editAccount(props.activeAccount)}
                                        radius="md"
                                    >
                                    Edit Account
                                </Button>
                                <Button
                                    variant="outline"
                                    color="gray"
                                    size="sm"
                                    onClick={props.addAccount}
                                    radius="md"
                                >
                                    Create New Account
                                </Button>
                            </Group>
                        }
                    </Group>
                    <Pagination color="indigo" size="sm" radius="md"
                        value={currentPage}
                        onChange={setCurrentPage}
                        total={totalPages}
                    />
                </Group>
            </>}
        </Stack>
    )
}

function filterData(data: bankAccountStruct[] | ledgerStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            const value = (item as any)[key]
            if (typeof value === 'string') {
                return value.toLowerCase().includes(query)
            } else if (typeof value === 'number') {
                return value.toString().includes(query)
            }
            return false
        })
    )
}
type sortByType = 'id' | 'date' | 'description' | 'amount' | 'balance' | 'account_id' | 'project_id' | null
function sortData(
    data: bankAccountStruct[] | ledgerStruct[],
    payload: { sortBy: sortByType, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
                const aVal = a[sortBy] as number
                const bVal = b[sortBy] as number
                return payload.reversed ? bVal - aVal : aVal - bVal
            } else if (typeof a[sortBy] === 'string' && typeof b[sortBy] === 'string') {
                const aVal = a[sortBy] as string
                const bVal = b[sortBy] as string
                return payload.reversed ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal)
            }
            return 0
        }),
        payload.search
    )
}

