import { useEffect, useState } from 'react'
import classes from '@/styles/table.module.css'
import { companyStruct } from '@/lib/interface'
import {
    Table, Group, Text, TextInput, rem,
    Stack, Paper, Select, Pagination, Button, Badge
} from '@mantine/core'
import { IconSearch } from '@tabler/icons-react'
import { Th, MenuComponent } from '@/components/ui/table'

interface Props {
    data: companyStruct[]
    canEdit: boolean
    view: (id: string) => void
    edit: (id: string) => void
    add: () => void
}
export default function CompanyTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof companyStruct | null>(null)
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

    const setSorting = (field: keyof companyStruct) => {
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
                <Text ta='center'>No companies found</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Company
                </Button>
            </Stack>
        )
    }

    const rows = paginatedData.map((row, index) => (
        <Table.Tr
            key={index}
            onClick={() => props.view(row.id!)}
            className={classes.row}
        >
            <Table.Td>
                <Text miw={100} size='sm' fw={400}>
                    {row.name}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {row.authority}
                </Text>
            </Table.Td>
            <Table.Td>
                <LicenseStatus expiryDate={row.license_expiry} />
            </Table.Td>
            <Table.Td>
                <RegistrationStatus value={row.vat_reg} />
            </Table.Td>
            <Table.Td>
                <RegistrationStatus value={row.ctax_reg} />
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                <MenuComponent
                    id={row.id || ''}
                    edit={props.edit}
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
                    Add Company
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
                                    Company Name
                                </Th>
                                <Th
                                    sorted={sortBy === 'owner'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('owner')}
                                >
                                    Issuing Authority
                                </Th>
                                <Th
                                    sorted={false}
                                    reversed={false}
                                    onSort={() => {}}
                                >
                                    License
                                </Th>
                                <Th
                                    sorted={false}
                                    reversed={false}
                                    onSort={() => {}}
                                >
                                    VAT
                                </Th>
                                <Th
                                    sorted={false}
                                    reversed={false}
                                    onSort={() => {}}
                                >
                                    CTAX
                                </Th>
                            </Table.Tr>
                        </Table.Tbody>
                        <Table.Tbody>
                            {rows.length > 0 ? (
                                rows
                            ) : (
                                <Table.Tr>
                                    <Table.Td colSpan={3}>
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
                    label="Companies per page"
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

function LicenseStatus({ expiryDate }: { expiryDate: number }) {
    const isExpired = new Date(expiryDate) < new Date()

    return (
        <Badge
            variant="outline"
            color={isExpired ? 'red' : 'green'}
            size="md"
            radius="md"
        >
            {isExpired ? 'Expired' : 'Valid'}
        </Badge>
    )
}
function RegistrationStatus({ value }: { value: string | null }) {
    return (
        <Badge
            variant="outline"
            color={value ? 'green' : 'red'}
            size="md"
            radius="md"
        >
            {value ? 'Registered' : 'Not Registered'}
        </Badge>
    )
}
function filterData(data: companyStruct[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            if (typeof item[key as keyof companyStruct] === 'string') {
                return (item[key as keyof companyStruct] as string)
                    .toLowerCase()
                    .includes(query)
            }
            return false
        })
    )
}
function sortData(
    data: companyStruct[],
    payload: { sortBy: keyof companyStruct | null, reversed: boolean, search: string }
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