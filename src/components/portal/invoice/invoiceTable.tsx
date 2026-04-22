import { useEffect, useState } from 'react'
import { invoiceStruct } from '@/lib/interface'
import { numberFormatter } from '@/lib/utils'
import classes from '@/styles/table.module.css'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, Select, TextInput, rem,
    Stack, Paper, Button, Badge, Pagination
} from '@mantine/core'

interface Props {
    data: invoiceStruct[]
    add: () => void
    edit: (id: string) => void
    remove: (id: string) => void
    transaction: (id: string, type: 'payment' | 'refund') => void
    canEdit: boolean
    view: (invoice: invoiceStruct, status: string) => void
}
export default function InvoiceTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof invoiceStruct>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(true)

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

    useEffect(() => {
        setSortedData(sortData(props.data, { sortBy: 'date', reversed: true, search }))
    }, [props.data, search])

    const setSorting = (field: keyof invoiceStruct) => {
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

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' maw={1200} mx='auto'>
                <Text ta='center'>No data</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    disabled={!props.canEdit}
                >
                    Add Invoice
                </Button>
            </Stack>
        )
    }

    const rows = paginatedData.map((row) => (
        <Table.Tr
            key={row.id}
            onClick={() => props.view(row, row.status)}
            className={classes.row}
        >
            <Table.Td>
                <Text size='sm' fw={400}>{row.contact}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>{row.number}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {new Date(row.date).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {new Date(row.due).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {`AED ${numberFormatter(row.amount)}`}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {`AED ${numberFormatter(row.paid ?? 0)}`}
                </Text>
            </Table.Td>
            <Table.Td>
                <InvoiceStatus status={row.status} />
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                <MenuComponent
                    id={row.id}
                    edit={props.edit}
                    remove={props.remove}
                    transaction={props.transaction}
                    canEdit={props.canEdit}
                    onClick={(e) => e.stopPropagation()}
                />
            </Table.Td>
        </Table.Tr>
    ))

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>

            <Group justify='space-between'>
                <TextInput
                    placeholder="Search by any field"
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={search}
                    onChange={handleSearchChange}
                    radius='md'
                />
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Invoice
                </Button>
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
                                    sorted={sortBy === 'contact'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('contact')}
                                >
                                    Contact
                                </Th>
                                <Th
                                    sorted={sortBy === 'number'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('number')}
                                >
                                    Invoice Number
                                </Th>
                                <Th
                                    sorted={sortBy === 'date'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('date')}
                                >
                                    Date
                                </Th>
                                <Th
                                    sorted={sortBy === 'due'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('due')}
                                >
                                    Due Date
                                </Th>
                                <Th
                                    sorted={sortBy === 'amount'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('amount')}
                                >
                                    Total
                                </Th>
                                <Th
                                    sorted={sortBy === 'paid'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('paid')}
                                >
                                    Paid
                                </Th>
                                <Th
                                    sorted={sortBy === 'status'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('status')}
                                >
                                    Status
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

function filterData(data: invoiceStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            if (typeof item[key as keyof invoiceStruct] === 'string') {
                const value = item[key as keyof invoiceStruct] as string
                return value.toLowerCase().includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: invoiceStruct[],
    payload: { sortBy: keyof invoiceStruct | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
                return payload.reversed ?
                    (b[sortBy] as number) - (a[sortBy] as number) :
                    (a[sortBy] as number) - (b[sortBy] as number)
            } else if (typeof a[sortBy] === 'string' && typeof b[sortBy] === 'string') {
                return payload.reversed ?
                    (b[sortBy] as string).localeCompare(a[sortBy] as string) :
                    (a[sortBy] as string).localeCompare(b[sortBy] as string)
            }
            return 0
        }),
        payload.search
    )
}
export function InvoiceStatus({status}: {status: String}) {
    let color = 'orange'
    if (status === 'Paid') color = 'green'
    if (status === 'Overdue') color = 'red'
    if (status === 'Refunded') color = 'gray'
    if (status === 'payment') color = 'green'
    if (status === 'refund') color = 'red'

    return (
        <Badge
            variant="outline"
            color={color}
            size="md"
            radius="md"
            ml='auto'
        >
            {status}
        </Badge>
    )
}