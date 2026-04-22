import { useEffect, useState } from 'react'
import classes from '@/styles/table.module.css'
import {
    Table, Group, Text, TextInput, rem,
    Stack, Paper, Select, Pagination, Button, Badge
} from '@mantine/core'
import { IconSearch } from '@tabler/icons-react'
import type { User } from '@prisma/client'
import { Th, MenuComponent } from '@/components/ui/table'

interface Props {
    data: User[]
    canEdit: boolean
    view: (id: string) => void
    edit: (id: string) => void
    remove: (id: string) => void
    changePassword: (id: string) => void
    add: () => void
}
export default function UserTable(props: Props) {
    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState(props.data)
    const [sortBy, setSortBy] = useState<keyof User | null>(null)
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

    const setSorting = (field: keyof User) => {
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
        setSortedData(sortData(props.data, { sortBy: 'display_name', reversed: false, search }))
    }, [props.data, search])

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' maw={1200} mx='auto'>
                <Text ta='center'>No users found</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add User
                </Button>
            </Stack>
        )
    }

    const rows = paginatedData.map((row, index) => (
        <Table.Tr
            key={index}
            onClick={() => props.view(row.id)}
            className={classes.row}
        >
            <Table.Td>
                <Text miw={150} size='sm' fw={400}>
                    {row.display_name}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text miw={200} size='sm' fw={400}>
                    {row.email}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {new Date(row.last_sign_in_at).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size='sm' fw={400}>
                    {new Date(row.updated_at).toISOString().split('T')[0]}
                </Text>
            </Table.Td>
            <Table.Td>
                <Badge
                    variant={row.is_admin ? 'filled' : 'outline'}
                    color={row.is_admin ? 'blue' : 'gray'}
                    size="sm"
                >
                    {row.is_admin ? 'Admin' : 'User'}
                </Badge>
            </Table.Td>
            <Table.Td style={{ width: '30px', position: 'relative' }}>
                <MenuComponent
                    id={row.id}
                    edit={props.edit}
                    remove={props.remove}
                    changePassword={props.changePassword}
                    canEdit={props.canEdit}
                    onClick={(e) => e.stopPropagation()}
                />
            </Table.Td>
        </Table.Tr>
    ))

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
            <Group justify="space-between">
                <TextInput
                    placeholder="Search users..."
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
                    Add User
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
                                    sorted={sortBy === 'display_name'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('display_name')}
                                >
                                    Display Name
                                </Th>
                                <Th
                                    sorted={sortBy === 'email'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('email')}
                                >
                                    Email
                                </Th>
                                <Th
                                    sorted={sortBy === 'last_sign_in_at'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('last_sign_in_at')}
                                >
                                    Last Sign In
                                </Th>
                                <Th
                                    sorted={sortBy === 'updated_at'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('updated_at')}
                                >
                                    Last Updated
                                </Th>
                                <Th
                                    sorted={sortBy === 'is_admin'}
                                    reversed={reverseSortDirection}
                                    onSort={() => setSorting('is_admin')}
                                >
                                    Role
                                </Th>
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
                    label="Users per page"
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

function sortData(
    data: User[],
    payload: { sortBy: keyof User | null; reversed: boolean; search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            if (payload.reversed) {
                return String(b[sortBy]).localeCompare(String(a[sortBy]))
            }

            return String(a[sortBy]).localeCompare(String(b[sortBy]))
        }),
        payload.search
    )
}
function filterData(data: User[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        item.display_name.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query)
    )
}