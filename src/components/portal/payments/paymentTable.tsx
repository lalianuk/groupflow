import classes from '@/styles/table.module.css'
import { useCallback, useEffect, useState } from 'react'
import { paymentStruct } from '@/lib/interface'
import { numberFormatter } from '@/lib/utils'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, Select, TextInput, rem,
    Stack, Paper, Pagination, Button, Tabs, Badge
} from '@mantine/core'
import { IconSearch} from '@tabler/icons-react'

interface Props {
    data: paymentStruct[]
    add: () => void
    edit: (id: string) => void
    remove: (id: string) => void
    canEdit: boolean
    view: (payment: paymentStruct) => void
    activeTab: string | null
    setActiveTab: (value: string | null) => void
    assignPayment: () => void
}
export default function PaymentTable(props: Props) {

    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof paymentStruct | null>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)

    const [itemsPerPage, setItemsPerPage] = useState(25)
    const [currentPage, setCurrentPage] = useState(1)
    const totalPages = Math.ceil(sortedData.length / itemsPerPage)
    const paginatedData = sortedData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    const setSorting = useCallback((field: keyof paymentStruct, reverse?: boolean) => {
        let reversed = reverse
        if (reversed === undefined) {
            reversed = field === sortBy ? !reverseSortDirection : false
        }
        setReverseSortDirection(reversed)
        setSortBy(field)
        setSortedData(sortData(props.data, { sortBy: field, reversed, search }))
    }, [props.data, sortBy, reverseSortDirection, search, setSortedData])

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = event.currentTarget
        setSearch(value)
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search: value }))
    }

    const isDatePastOrToday = (date: number) => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const rowDate = new Date(date)
        return rowDate <= today
    }

    useEffect(() => {
        setCurrentPage(1)
    }, [itemsPerPage])

    useEffect(() => {
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search }))
    }, [props.data, sortBy, reverseSortDirection, search, setSortedData])

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
                <Tabs
                    value={props.activeTab}
                    onChange={props.setActiveTab}
                    color='indigo'
                    mb='md'
                >
                    <Tabs.List>
                        <Tabs.Tab value="payments">Past Payments</Tabs.Tab>
                        <Tabs.Tab value="future-payments">Scheduled Payments</Tabs.Tab>
                    </Tabs.List>
                </Tabs>
                <Text ta='center'>No data</Text>
                <Group justify='center'>
                    <Button variant="outline" color='indigo' radius='md'
                        onClick={() => props.add()}
                        disabled={!props.canEdit}
                    >
                        Add Payment
                    </Button>
                </Group>
            </Stack>
        )
    }

    const rows = paginatedData.map((row) => (
        <Table.Tr
            key={row.id}
            onClick={() => props.view(row)}
            className={classes.row}
            style={{
                backgroundColor: props.activeTab === 'future-payments' && isDatePastOrToday(row.date)
                    ? '#ffeded' : undefined,
            }}
        >
            <Table.Td>
                <Badge
                    variant="outline"
                    radius="sm"
                    color={
                        row.direction === 'pay-in' || row.direction === 'refund-in'
                            ? 'green'
                            : 'red'
                    }
                >
                    {row.direction === 'pay-in' || row.direction === 'refund-in' ? 'CR' : 'DB'}
                </Badge>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {new Date(row.date).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td maw={300}>
                <Text size='sm' fw={400}>{row.source}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.invoiceNumber ? row.invoiceNumber : row.on_account ? 'On Account' : 'Multiple'}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>{row.contact}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {`AED ${numberFormatter(Math.abs(row.amount))}`}
                </Text>
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                <MenuComponent
                    id={row.id}
                    edit={props.edit}
                    remove={props.remove}
                    canEdit={props.canEdit}
                    onClick={(e) => e.stopPropagation()}
                />
            </Table.Td>
        </Table.Tr>
    ))

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
            <Tabs
                value={props.activeTab}
                onChange={props.setActiveTab}
                color='indigo'
                mb='md'
            >
                <Tabs.List>
                    <Tabs.Tab value="payments">Past Payments</Tabs.Tab>
                    <Tabs.Tab value="future-payments">Scheduled Payments</Tabs.Tab>
                </Tabs.List>
            </Tabs>

            <Group justify='space-between'>
                <TextInput
                    placeholder="Search by any field"
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={search}
                    onChange={handleSearchChange}
                    radius='md'
                />
                <Group gap='xs'>
                    <Button variant="outline" color='indigo'
                        onClick={() => props.assignPayment()}
                        radius='md'
                        disabled={!props.canEdit}
                    >
                        Assign Payment
                    </Button>
                    <Button variant="outline" color='indigo'
                        onClick={() => props.add()}
                        radius='md'
                        disabled={!props.canEdit}
                    >
                        Add Payment
                    </Button>
                </Group>
            </Group>

            <Paper
                withBorder
                radius="md"
                p='lg'
                w='100%'
            >
                <Table.ScrollContainer minWidth={850} type="native">
                    <Table
                        horizontalSpacing="md"
                        verticalSpacing="xs"
                        miw={850}
                        layout="auto"
                    >
                        <Table.Tbody>
                            <Table.Tr>
                                <Th
                                    sorted={sortBy === 'direction'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('direction')}
                                >
                                    Type
                                </Th>
                                <Th
                                    sorted={sortBy === 'date'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('date')}
                                >
                                    Date
                                </Th>
                                <Th
                                    sorted={sortBy === 'source'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('source')}
                                >
                                    Ref
                                </Th>
                                <Th
                                    sorted={sortBy === 'invoiceNumber'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('invoiceNumber')}
                                >
                                    Invoice Number
                                </Th>
                                <Th
                                    sorted={sortBy === 'contact'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('contact')}
                                >
                                    Contact
                                </Th>
                                <Th
                                    sorted={sortBy === 'amount'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('amount')}
                                >
                                    Amount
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

            {props.activeTab === 'future-payments' && (
                <Text size="sm" c="dimmed" mt="md">
                    <strong>Note:</strong> Future payments are used for cashflow projections and are not recorded against invoices.
                    Payments with past dates are highlighted in red. For these, please either delete the entry or edit it with
                    accurate dates and amounts before resubmitting. Payments submitted with past dates will be automatically
                    applied to the corresponding invoice.
                </Text>
            )}

            <Group justify="space-between">
                <Select radius='md' size='sm'
                    data={['10', '25', '50', '100']}
                    value={itemsPerPage.toString()}
                    onChange={(value) => setItemsPerPage(Number(value))}
                    label="Transactions per page"
                    allowDeselect={false}
                />
                <Pagination color="indigo" size="sm" radius="md"
                    value={currentPage}
                    onChange={setCurrentPage}
                    total={totalPages}
                />
            </Group>
        </Stack>
    )
}

function filterData(data: paymentStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            const value = item[key as keyof paymentStruct]
            if (typeof value === 'string') {
                return value.toLowerCase().includes(query)
            } else if (typeof value === 'number') {
                return value.toString().includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: paymentStruct[],
    payload: { sortBy: keyof paymentStruct | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            if (sortBy === 'direction') {
                return payload.reversed
                    ? b[sortBy].localeCompare(a[sortBy])
                    : a[sortBy].localeCompare(b[sortBy])
            }
            if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
                return payload.reversed
                    ? (b[sortBy] as number) - (a[sortBy] as number)
                    : (a[sortBy] as number) - (b[sortBy] as number)
            } else if (typeof a[sortBy] === 'string' && typeof b[sortBy] === 'string') {
                return payload.reversed
                    ? (b[sortBy] as string).localeCompare((a[sortBy] as string))
                    : (a[sortBy] as string).localeCompare((b[sortBy] as string))
            }
            return 0
        }),
        payload.search
    )
}