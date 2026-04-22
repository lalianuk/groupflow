import { useEffect, useState } from 'react'
import classes from '@/styles/table.module.css'
import { projectStruct } from '@/lib/interface'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, TextInput, rem,
    Stack, Paper, Select, Pagination, Button, Badge
} from '@mantine/core'

interface Props {
    data: projectStruct[]
    canEdit: boolean
    view: (project: projectStruct) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
}
export default function ProjectTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof projectStruct | null>(null)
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

    const setSorting = (field: keyof projectStruct) => {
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
                <Text ta='center'>No projects found</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Project
                </Button>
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
                <Text miw={120} size='sm' fw={500}>
                    {row.company_name}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text miw={100} size='sm' fw={400}>
                    {row.number}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {new Date(row.start).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {new Date(row.end).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.cargo}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.type}
                </Text>
            </Table.Td>
            <Table.Td>
                <ProjectStatus status={row.status} />
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                <MenuComponent
                    id={row.id || ''}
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
                    Add Project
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
                                    sorted={sortBy === 'company'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('company')}
                                >
                                    Company
                                </Th>
                                <Th
                                    sorted={sortBy === 'number'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('number')}
                                >
                                    Number
                                </Th>
                                <Th
                                    sorted={sortBy === 'start'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('start')}
                                >
                                    Start
                                </Th>
                                <Th
                                    sorted={sortBy === 'end'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('end')}
                                >
                                    End
                                </Th>
                                <Th
                                    sorted={sortBy === 'cargo'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('cargo')}
                                >
                                    Cargo
                                </Th>
                                <Th
                                    sorted={sortBy === 'type'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('type')}
                                >
                                    Type
                                </Th>
                                <Th
                                    sorted={sortBy === 'status'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('status')}
                                >
                                    Status
                                </Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Tbody>
                        <Table.Tbody>
                            {rows.length > 0 ? (
                                rows
                            ) : (
                                <Table.Tr>
                                    <Table.Td colSpan={8}>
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
                    label="Projects per page"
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


function filterData(data: projectStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            if (typeof item[key as keyof projectStruct] === 'string') {
                return (item[key as keyof projectStruct] as string)
                    .toLowerCase()
                    .includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: projectStruct[],
    payload: { sortBy: keyof projectStruct | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'})

    return filterData(
        [...data].sort((a, b) => {
            if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
                return payload.reversed
                    ? (b[sortBy] as number) - (a[sortBy] as number)
                    : (a[sortBy] as number) - (b[sortBy] as number)
            } else if (typeof a[sortBy] === 'string' && typeof b[sortBy] === 'string') {
                return payload.reversed
                    ? collator.compare(b[sortBy] as string, a[sortBy] as string)
                    : collator.compare(a[sortBy] as string, b[sortBy] as string)
            }
            return 0
        }),
        payload.search
    )
}
function ProjectStatus({ status }: { status: string }) {
    const getColor = () => {
        switch (status.toLowerCase()) {
            case 'completed':
                return 'green'
            case 'in progress':
                return 'blue'
            case 'pending':
                return 'yellow'
            default:
                return 'gray'
        }
    }

    return (
        <Badge
            variant="outline"
            color={getColor()}
            size="md"
            radius="md"
        >
            {status}
        </Badge>
    )
}