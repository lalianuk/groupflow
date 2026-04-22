import { useCallback, useEffect, useState } from 'react'
import { payrollStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import classes from '@/styles/table.module.css'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'
import {
    Table, Group, Text, TextInput, rem, Stack,
    Paper, Select, Pagination, Button
} from '@mantine/core'

const formatter = currencyFormatter(currencyTypes.AED)

interface Props {
    data: payrollStruct[]
    canEdit: boolean
    view: (payroll: payrollStruct) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
}

export default function PayrollTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof payrollStruct | null>('period_start')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)

    const [itemsPerPage, setItemsPerPage] = useState(25)
    const [currentPage, setCurrentPage] = useState(1)
    const totalPages = Math.ceil(sortedData.length / itemsPerPage)
    const paginatedData = sortedData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    const setSorting = useCallback((field: keyof payrollStruct, reverse?: boolean) => {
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

    useEffect(() => {
        setCurrentPage(1)
    }, [itemsPerPage])

    useEffect(() => {
        setSortedData(sortData(props.data, { sortBy, reversed: reverseSortDirection, search }))
    }, [props.data, sortBy, reverseSortDirection, search, setSortedData])

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' miw={1200} mx='auto' mt='lg' w='95%'>
                <Text ta='center'>No data</Text>
                <Group justify='center'>
                    <Button variant="outline" color='indigo' radius='md'
                        onClick={() => props.add()}
                        disabled={!props.canEdit}
                    >
                        New Payroll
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
                <Text miw={120} size='sm' fw={400}>
                    {row.period_description}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {new Date(row.payment_date).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.employees.length} employees
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                    {formatter.format(row.total_amount)}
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
        <Stack p='xl' miw={1200} mx='auto' mt='lg' w='95%'>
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
                    New Payroll
                </Button>
            </Group>

            <Paper
                withBorder
                radius="md"
                p='lg'
                w='100%'
            >
                <Table.ScrollContainer minWidth={1050} type="native">
                    <Table
                        horizontalSpacing="md"
                        verticalSpacing="xs"
                        miw={1050}
                        layout="auto"
                    >
                        <Table.Tbody>
                            <Table.Tr>
                                <Th
                                    sorted={sortBy === 'period_description'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('period_description')}
                                >
                                    Period
                                </Th>
                                <Th
                                    sorted={sortBy === 'payment_date'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('payment_date')}
                                >
                                    Payment Date
                                </Th>
                                <Th
                                    sorted={sortBy === 'employees'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('employees')}
                                >
                                    Employees
                                </Th>
                                <Th
                                    sorted={sortBy === 'total_amount'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('total_amount')}
                                >
                                    Total Amount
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
                    label="Payroll records per page"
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

function filterData(data: payrollStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            const value = item[key as keyof payrollStruct]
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
    data: payrollStruct[],
    payload: { sortBy: keyof payrollStruct | null, reversed: boolean, search: string }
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