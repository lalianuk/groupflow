import { useEffect, useState } from 'react'
import classes from '@/styles/table.module.css'
import { tankStruct } from '@/lib/interface'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, TextInput, rem,
    Stack, Paper, Select, Pagination, Button, Badge
} from '@mantine/core'


interface Props {
    data: tankStruct[]
    canEdit: boolean
    view: (tank: tankStruct) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
    load: (id: string) => void
    discharge: (id: string) => void
    transfer: (id: string) => void
}
export default function TankTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof tankStruct | null>(null)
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

    const setSorting = (field: keyof tankStruct) => {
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
        setSortedData(sortData(props.data, { sortBy: 'number', reversed: true, search }))
    }, [props.data, search])

    const rows = paginatedData.map((row) => {
        const daysUntilContractEnd = Math.ceil((new Date(row.contract_end).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
        const contractEndingSoon = daysUntilContractEnd < 15 && row.is_active

        return (
            <Table.Tr
                key={row.id}
                onClick={() => props.view(row)}
                className={classes.row}
                style={{ opacity: row.is_active ? 1 : 0.5 }}
            >
                <Table.Td>
                    <Text size='sm' fw={400}>
                        {row.number}
                    </Text>
                </Table.Td>
                <Table.Td>
                    <Group justify="start">
                        <Text
                            size='sm'
                            fw={400}
                            style={contractEndingSoon ? {
                                border: '1px solid var(--mantine-color-red-6)',
                                padding: '4px 8px',
                                borderRadius: '8px',
                                whiteSpace: 'nowrap'
                            } : {
                                whiteSpace: 'nowrap'
                            }}
                        >
                            {new Date(row.contract_end).toISOString().split('T')[0]}
                        </Text>
                    </Group>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400}>
                        {row.current_cargo ? row.current_cargo.charAt(0).toUpperCase() + row.current_cargo.slice(1) : 'Empty'}
                    </Text>
                </Table.Td>
                <Table.Td>
                    <Stack gap={0}>
                        <Text size='sm' fw={400}>
                            {row.current_volume.toLocaleString()}
                        </Text>
                        {row.current_cbm_mt && (
                            <Text span size="xs" c="dimmed">
                                ~{(row.current_volume / row.current_cbm_mt).toLocaleString()} CBM
                            </Text>
                        )}
                    </Stack>
                </Table.Td>
                <Table.Td>
                    <Stack gap={0}>
                        <Text size='sm' fw={400}>
                            {row.capacity_total.toLocaleString()}
                        </Text>
                        <Text span size="xs" c="dimmed">
                            Op: {row.capacity_service.toLocaleString()}
                        </Text>
                    </Stack>
                </Table.Td>
                <Table.Td>
                    <Badge
                        variant='outline'
                        radius="md"
                        color={row.status === 'empty' || row.status === 'inactive' ? 'red' :
                               row.status === 'filled' ? 'green' :
                               row.status === 'partial' ? 'yellow' : 'blue'}
                    >
                        {row.status}
                    </Badge>
                </Table.Td>
                <Table.Td>
                    <Badge
                        variant='outline'
                        radius="md"
                        color={row.is_active ? 'green' : 'red'}
                    >
                        {row.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                </Table.Td>
                <Table.Td style={{ width: '30px', position: 'relative' }}>
                    <MenuComponent
                        id={row.id || ''}
                        edit={props.edit}
                        remove={props.remove}
                        canEdit={props.canEdit}
                        onClick={(e) => e.stopPropagation()}
                        transfer={row.is_active ? props.transfer : undefined}
                    />
                </Table.Td>
            </Table.Tr>
        )
    })

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' maw={1200} mx='auto'>
                <Text ta='center'>No tanks found</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Tank
                </Button>
            </Stack>
        )
    }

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
                    Add Tank
                </Button>
            </Group>

            <Paper withBorder radius="md" p='lg' w='100%'>
                <Table.ScrollContainer minWidth={850} type="native">
                    <Table horizontalSpacing="md" verticalSpacing="xs" miw={850} layout="auto">
                        <Table.Tbody>
                            <Table.Tr>
                                <Th
                                    sorted={sortBy === 'number'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('number')}
                                >
                                    Number
                                </Th>
                                <Th
                                    sorted={sortBy === 'contract_end'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('contract_end')}
                                >
                                    Contract End
                                </Th>
                                <Th
                                    sorted={sortBy === 'current_cargo'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('current_cargo')}
                                >
                                    Cargo
                                </Th>
                                <Th
                                    sorted={sortBy === 'current_volume'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('current_volume')}
                                >
                                    Current MT
                                </Th>
                                <Th
                                    sorted={sortBy === 'capacity_service'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('capacity_service')}
                                >
                                    Capacity CBM
                                </Th>
                                <Th
                                    sorted={sortBy === 'status'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('status')}
                                >
                                    Status
                                </Th>
                                <Th
                                    sorted={sortBy === 'is_active'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('is_active')}
                                >
                                    Active
                                </Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Tbody>
                        <Table.Tbody>
                            {rows.length > 0 ? (
                                rows
                            ) : (
                                <Table.Tr>
                                    <Table.Td colSpan={5}>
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
                    label="Tanks per page"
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

function filterData(data: tankStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            if (typeof item[key as keyof tankStruct] === 'string') {
                return (item[key as keyof tankStruct] as string)
                    .toLowerCase()
                    .includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: tankStruct[],
    payload: { sortBy: keyof tankStruct | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            if (sortBy === 'number') {
                const numA = parseFloat(a[sortBy] as string) || 0
                const numB = parseFloat(b[sortBy] as string) || 0
                return payload.reversed ? numB - numA : numA - numB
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