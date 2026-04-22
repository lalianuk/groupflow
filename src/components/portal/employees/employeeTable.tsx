import { useCallback, useEffect, useState } from 'react'
import { employeeStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import classes from '@/styles/table.module.css'
import { generateEmployeeListPDF } from '@/lib/pdfExport/employeePDF'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, TextInput, rem, Stack,
    Paper, Select, Pagination, Button
} from '@mantine/core'


interface Props {
    data: employeeStruct[]
    canEdit: boolean
    view: (employee: employeeStruct) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
}
export default function EmployeeTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof employeeStruct | null>('first_name')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)

    const [itemsPerPage, setItemsPerPage] = useState(25)
    const [currentPage, setCurrentPage] = useState(1)
    const totalPages = Math.ceil(sortedData.length / itemsPerPage)
    const paginatedData = sortedData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    const setSorting = useCallback((field: keyof employeeStruct, reverse?: boolean) => {
        let reversed = reverse
        if (reversed === undefined) {
            reversed = field === sortBy ? !reverseSortDirection : false
        }
        setReverseSortDirection(reversed)
        setSortBy(field)
        setSortedData(sortData(props.data, { sortBy: field, reversed, search }))
    }, [props.data, sortBy, reverseSortDirection, search])

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = event.currentTarget
        setSearch(value)
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search: value }))
    }

    useEffect(() => {
        setCurrentPage(1)
    }, [itemsPerPage])

    useEffect(() => {
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search }))
    }, [props.data, sortBy, reverseSortDirection, search])

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
                <Text ta='center'>No data</Text>
                <Group justify='center'>
                    <Button variant="outline" color='indigo' radius='md'
                        onClick={() => props.add()}
                        disabled={!props.canEdit}
                    >
                        Add Employee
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
        >
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.first_name} {row.last_name}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>{row.position}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>{row.company.name || 'N/A'}</Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {currencyFormatter(currencyTypes.AED).format(row.monthly_salary)}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {new Date(row.join_date).toISOString().split('T')[0]}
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
                />
                <Group gap='xs'>
                    <Button
                        variant="outline"
                        color="gray"
                        onClick={() => generateEmployeeListPDF(props.data)}
                        radius='md'
                    >
                        Export List
                    </Button>
                    <Button variant="outline" color='indigo'
                        onClick={() => props.add()}
                        radius='md'
                        disabled={!props.canEdit}
                    >
                        Add Employee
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
                                    sorted={sortBy === 'first_name'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('first_name')}
                                >
                                    Name
                                </Th>
                                <Th
                                    sorted={sortBy === 'position'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('position')}
                                >
                                    Position
                                </Th>
                                <Th
                                    sorted={false}
                                    reversed={false}
                                    onSort={() => {}}
                                >
                                    Company
                                </Th>
                                <Th
                                    sorted={sortBy === 'monthly_salary'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('monthly_salary')}
                                >
                                    Monthly Salary
                                </Th>
                                <Th
                                    sorted={sortBy === 'join_date'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('join_date')}
                                >
                                    Join Date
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
                    label="Employees per page"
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

function filterData(data: employeeStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            const value = item[key as keyof employeeStruct]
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
    data: employeeStruct[],
    payload: { sortBy: keyof employeeStruct | null, reversed: boolean, search: string }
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