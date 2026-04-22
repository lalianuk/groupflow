import { useDrawer } from '../shell/drawerStack'
import { useSelector, useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { RootState } from '@/redux/store'
import { hasEditAccess } from '@/lib/auth/authorization'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PayrollFormWithFooter from './payrollForm'
import EmployeeView from '../employees/employeeView'
import { currencyTypes, payrollStruct } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import { getEmployeeList } from '@/lib/IO'
import { IconSearch } from '@tabler/icons-react'
import { Th } from '@/components/ui/table'
import Loading from '@/components/ui/loading'
import { DollarSign, Calendar, Users, FileText } from 'lucide-react'
import {
    Stack, Text, Group, Box, Button, Table, TextInput, rem
} from '@mantine/core'

const formatter = currencyFormatter(currencyTypes.AED)

export default function PayrollView({payrollId}: {payrollId: string}) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        employees: false,
    })

    const employees = useSelector((state: RootState) => state.data.employees)
    const payrolls = useSelector((state: RootState) => state.data.payrolls)

    const payroll : payrollStruct | undefined = useMemo(() => {
        return payrolls.data.find(p => p.id === payrollId)
    }, [payrolls.data, payrollId])

    const canEdit = useMemo(() => hasEditAccess('payroll'), [])

    const [sortedEmployees, setSortedEmployees] = useState<any[]>([])
    const [sortBy, setSortBy] = useState<string | null>('name')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)
    const [search, setSearch] = useState('')

    const filterData = useCallback((data: any[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.name.toLowerCase().includes(query) ||
            item.base_salary.toString().includes(query) ||
            item.bonuses.toString().includes(query) ||
            item.deductions.toString().includes(query) ||
            item.net_amount.toString().includes(query)
        )
    }, [])

    const sortData = useCallback((
        data: any[],
        sortBy: string | null,
        reversed: boolean,
        search: string
    ) => {
        let sortedData = [...data]
        if (sortBy) {
            sortedData.sort((a, b) => {
                if (sortBy === 'base_salary' || sortBy === 'bonuses' || sortBy === 'deductions' || sortBy === 'net_amount') {
                    return reversed ? b[sortBy] - a[sortBy] : a[sortBy] - b[sortBy]
                }
                return reversed
                    ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                    : String(a[sortBy]).localeCompare(String(b[sortBy]))
            })
        }
        return filterData(sortedData, search)
    }, [filterData])

    useEffect(() => {
        if (!employees.didFetch && !fetchingRef.current.employees) {
            fetchingRef.current.employees = true
            getEmployeeList().then((data) => {
                dispatch(dataStore.setEmployees(data))
                fetchingRef.current.employees = false
            })
        }
    }, [employees, fetchingRef, dispatch])

    useEffect(() => {
        if (payroll && employees.didFetch) {
            const employeeData = payroll.employees.map(pe => {
                const employee = employees.data.find(emp => emp.id === pe.employee_id)
                return {
                    ...pe,
                    employee,
                    name: employee ? `${employee.first_name} ${employee.last_name}` : 'Unknown'
                }
            })
            setSortedEmployees(sortData(employeeData, sortBy, reverseSortDirection, search))
        }
    }, [payroll, employees, sortBy, reverseSortDirection, search, setSortedEmployees, sortData])

    if (!employees.didFetch || fetchingRef.current.employees || !payroll) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <Text size="xl" fw={700}>{payroll.period_description} Payroll</Text>
                    </Group>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                ml="auto"
                                size="sm"
                                onClick={() => {
                                    pushDrawer(PayrollFormWithFooter({
                                        payrollId: payroll.id,
                                        close: () => closeDrawer(stack.length)
                                    }))
                                }}
                            >
                                Edit
                            </Button>
                        )}
                    </Group>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <Calendar size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Period Information</Text>
                    </Group>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Period Start:</Text>
                        <Text size="sm">{new Date(payroll.period_start).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Period End:</Text>
                        <Text size="sm">{new Date(payroll.period_end).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Payment Date:</Text>
                        <Text size="sm">{new Date(payroll.payment_date).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Duration:</Text>
                        <Text size="sm">
                            {Math.ceil((new Date(payroll.period_end).getTime() - new Date(payroll.period_start).getTime()) / (1000 * 60 * 60 * 24))} days
                        </Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <DollarSign size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Financial Summary</Text>
                    </Group>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Total Employees:</Text>
                        <Text size="sm">{payroll.employees.length}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Total Amount:</Text>
                        <Text size="sm">{formatter.format(payroll.total_amount)}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Average per Employee:</Text>
                        <Text size="sm">
                            {formatter.format(payroll.total_amount / payroll.employees.length)}
                        </Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <Users size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Employee Payroll Details</Text>
                    </Group>
                </Group>

                <TextInput
                    placeholder="Search employees..."
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={search}
                    onChange={(e) => setSearch(e.currentTarget.value)}
                    size="xs"
                    mb="sm"
                    radius="md"
                />

                <Box style={{ maxHeight: '400px', overflow: 'auto' }}>
                    <Table stickyHeader stickyHeaderOffset={0}>
                        <Table.Thead>
                            <Table.Tr>
                                <Th
                                    sorted={sortBy === 'name'}
                                    reversed={reverseSortDirection}
                                    onSort={() => {
                                        setSortBy('name')
                                        setReverseSortDirection(!reverseSortDirection)
                                    }}
                                >
                                    Employee
                                </Th>
                                <Th
                                    sorted={sortBy === 'base_salary'}
                                    reversed={reverseSortDirection}
                                    onSort={() => {
                                        setSortBy('base_salary')
                                        setReverseSortDirection(!reverseSortDirection)
                                    }}
                                >
                                    Base Salary
                                </Th>
                                <Th
                                    sorted={sortBy === 'net_amount'}
                                    reversed={reverseSortDirection}
                                    onSort={() => {
                                        setSortBy('net_amount')
                                        setReverseSortDirection(!reverseSortDirection)
                                    }}
                                >
                                    Net Amount
                                </Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {sortedEmployees.map((pe, index) => (
                                <Table.Tr
                                    key={index}
                                    onClick={() => {
                                        if (pe.employee) {
                                            pushDrawer({
                                                content: <EmployeeView employeeId={pe.employee.id} />
                                            })
                                        }
                                    }}
                                    style={{
                                        cursor: pe.employee ? 'pointer' : 'default',
                                        transition: 'background-color 0.2s ease'
                                    }}
                                    className={pe.employee ? "hover:bg-gray-50" : ""}
                                >
                                    <Table.Td>
                                        <Group gap="xs" align="center">
                                            <Text size="sm" fw={500}>
                                                {pe.name}
                                            </Text>
                                        </Group>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">
                                            {formatter.format(pe.base_salary)}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm" fw={600}>
                                            {formatter.format(pe.net_amount)}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </Box>
            </Box>

            {payroll.notes && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group justify="space-between" align="center" mb="md">
                        <Group gap="xs">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Additional Notes</Text>
                        </Group>
                    </Group>
                    <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {payroll.notes}
                    </Text>
                </Box>
            )}
        </Stack>
    )
}