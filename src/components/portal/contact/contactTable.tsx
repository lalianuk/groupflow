import { useEffect, useState } from 'react'
import { contactStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import classes from '@/styles/table.module.css'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, TextInput, rem, Stack,
    Paper, Select, Pagination, Badge, Button
} from '@mantine/core'

interface Props {
    data: contactStruct[]
    canEdit: boolean
    view: (contact: contactStruct) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
}
export default function ContactTable(props: Props) {

    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof contactStruct | null>(null)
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

    const setSorting = (field: keyof contactStruct) => {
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
        setSortedData(sortData(props.data, { sortBy: 'name', reversed: true, search }))
    }, [props.data, search])

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' maw={1200} mx='auto'>
                <Text ta='center'>No data - Add invoice to track contact</Text>
            </Stack>
        )
    }

    const rows = paginatedData.map((row, index) => (
        <Table.Tr
            key={index}
            onClick={() => props.view(row)}
            className={classes.row}
        >
            <Table.Td>
                <Text miw={100} size='sm' fw={400}>
                    {row.name}
                </Text>
            </Table.Td>
            <Table.Td>
                <ContactType type={row.type} />
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(currencyTypes.AED).format(row.invoiced)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(currencyTypes.AED).format(row.total_payments)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(currencyTypes.AED).format(row.outstanding)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {currencyFormatter(currencyTypes.AED).format(row.total_planned)}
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

            <Group justify='space-between'>
                <TextInput
                    placeholder="Search by any field"
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={search}
                    onChange={handleSearchChange}
                    radius='md'
                    label='Search'
                />
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Contact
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
                                    sorted={sortBy === 'name'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('name')}
                                >
                                    Name
                                </Th>
                                <Th
                                    sorted={sortBy === 'type'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('type')}
                                >
                                    Type
                                </Th>
                                <Th
                                    sorted={sortBy === 'invoiced'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('invoiced')}
                                >
                                    Invoiced
                                </Th>
                                <Th
                                    sorted={sortBy === 'total_payments'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('total_payments')}
                                >
                                    Payments
                                </Th>
                                <Th
                                    sorted={sortBy === 'outstanding'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('outstanding')}
                                >
                                    Balance
                                </Th>
                                <Th
                                    sorted={sortBy === 'total_planned'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('total_planned')}
                                >
                                    Scheduled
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
                    label="Contacts per page"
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

function filterData(data: contactStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            if (typeof item[key as keyof contactStruct] === 'string') {
                return (item[key as keyof contactStruct] as string)
                    .toLowerCase()
                    .includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: contactStruct[],
    payload: { sortBy: keyof contactStruct | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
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
function ContactType({type}: {type: String}) {
    return (
        <Badge
            variant="outline"
            color={type === 'supplier' ? 'grape' : 'indigo'}
            size="md"
            radius="md"
        >
            {type}
        </Badge>
    )
}