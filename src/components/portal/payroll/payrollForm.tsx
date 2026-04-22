import { useForm } from "@mantine/form"
import { RootState } from "@/redux/store"
import { useSelector, useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { useEffect, useMemo, useRef, useState } from "react"
import { DateInput } from '@mantine/dates'
import { payrollStruct, employeeStruct } from "@/lib/interface"
import { PayrollEmployee } from "@prisma/client"
import { insertPayroll, updatePayroll, getEmployeeList } from "@/lib/IO"
import { currencyFormatter } from '@/lib/utils'
import { currencyTypes } from '@/lib/interface'
import Loading from "@/components/ui/loading"
import {
    Calendar, DollarSign, Save, FileText, Calculator, ChevronDown, Search
} from 'lucide-react'
import {
    Box, Button, Group, Stack, Textarea, Text, NumberInput,
    Paper, Table, Menu, TextInput, Checkbox, ScrollArea
} from "@mantine/core"

interface Props {
    payrollId?: string
    close: () => void
}

const formatter = currencyFormatter(currencyTypes.AED)

function PayrollForm({ payrollId, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        employees: false,
    })

    const payrolls = useSelector((state: RootState) => state.data.payrolls)
    const employees = useSelector((state: RootState) => state.data.employees)

    const [selectedEmployees, setSelectedEmployees] = useState<string[]>([])
    const [employeePayrollData, setEmployeePayrollData] = useState<Record<string, PayrollEmployee>>({})

    useEffect(() => {
        if (!employees.didFetch && !fetchingRef.current.employees) {
            fetchingRef.current.employees = true
            getEmployeeList().then((data) => {
                dispatch(dataStore.setEmployees(data))
                fetchingRef.current.employees = false
            })
        }
    }, [employees, fetchingRef, dispatch])

    const payroll = useMemo(() => {
        if (!payrollId) return null
        return payrolls.data.find(p => p.id === payrollId)
    }, [payrollId, payrolls.data])

    const activeEmployees = useMemo(() => {
        return employees.data.filter(emp => emp.is_active)
    }, [employees.data])

    const totalAmount = useMemo(() => {
        return Object.values(employeePayrollData).reduce((sum, emp) => sum + emp.net_amount, 0)
    }, [employeePayrollData])

    const form = useForm<payrollStruct>({
        initialValues: {
            id: payroll?.id || "",
            period_start: payroll?.period_start || Date.now(),
            period_end: payroll?.period_end || Date.now(),
            payment_date: payroll?.payment_date || Date.now(),
            notes: payroll?.notes || "",
            employees: payroll?.employees || [],
            employee_id: payroll?.employee_id || [],
            total_amount: payroll?.total_amount || 0,
            period_description: payroll?.period_description || "",
        },
        validate: {
            period_start: (value) => (value ? null : "Period start date is required"),
            period_end: (value, values) => {
                if (!value) return "Period end date is required"
                if (values.period_start && value < values.period_start) {
                    return "End date must be after start date"
                }
                return null
            },
            payment_date: (value) => (value ? null : "Payment date is required"),
        },
    })

    useEffect(() => {
        if (payroll && payroll.employees) {
            const employeeIds = payroll.employees.map(pe => pe.employee_id)
            setSelectedEmployees(employeeIds)

            const payrollData: Record<string, PayrollEmployee> = {}
            payroll.employees.forEach(pe => {
                payrollData[pe.employee_id] = pe
            })
            setEmployeePayrollData(payrollData)
        }
    }, [payroll])

    useEffect(() => {
        const newPayrollData: Record<string, PayrollEmployee> = {}

        selectedEmployees.forEach(employeeId => {
            const employee = employees.data.find(e => e.id === employeeId)
            if (employee) {
                const existing = employeePayrollData[employeeId]
                newPayrollData[employeeId] = {
                    employee_id: employeeId,
                    base_salary: existing?.base_salary || employee.monthly_salary,
                    bonuses: existing?.bonuses || 0,
                    deductions: existing?.deductions || 0,
                    gross_amount: 0,
                    net_amount: 0,
                    id: existing?.id || "",
                    payroll_id: existing?.payroll_id || "",
                }

                newPayrollData[employeeId].gross_amount =
                    newPayrollData[employeeId].base_salary +
                    newPayrollData[employeeId].bonuses
                newPayrollData[employeeId].net_amount =
                    newPayrollData[employeeId].gross_amount -
                    newPayrollData[employeeId].deductions
            }
        })

        setEmployeePayrollData(newPayrollData)
    }, [selectedEmployees, employees.data, employeePayrollData])

    const updateEmployeePayroll = (employeeId: string, field: keyof PayrollEmployee, value: number) => {
        setEmployeePayrollData(prev => {
            const updated = { ...prev }
            updated[employeeId] = { ...updated[employeeId], [field]: value }
            updated[employeeId].gross_amount =
                    updated[employeeId].base_salary +
                    updated[employeeId].bonuses
            updated[employeeId].net_amount =
                updated[employeeId].gross_amount -
                updated[employeeId].deductions

            return updated
        })
    }

    const handleSubmit = (values: payrollStruct) => {
        if (selectedEmployees.length === 0) {
            form.setFieldError('notes', 'Please select at least one employee')
            return
        }

        const finalize = () => {
            dispatch(dataStore.refreshData())
            close()
            form.reset()
            dispatch(dataStore.payrollsLoaded())
        }

        dispatch(dataStore.payrollsLoading())

        const employees: PayrollEmployee[] = selectedEmployees.map(empId => ({
            ...employeePayrollData[empId],
        }))

        if (payrollId) {
            updatePayroll({ ...values, employees}).then(() => finalize())
        } else {
            insertPayroll({ ...values, employees}).then(() => finalize())
        }
    }

    if (!employees.didFetch || fetchingRef.current.employees) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <DollarSign size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {payroll ? "Edit Payroll" : "New Payroll"}
                    </Text>
                </Group>
            </Box>

            <form id="payroll-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Calendar size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Payroll Period</Text>
                        </Group>

                        <Stack gap="md">
                            <Group grow>
                                <DateInput
                                    label="Period Start Date"
                                    placeholder="Select start date"
                                    {...form.getInputProps("period_start")}
                                    radius="md"
                                    leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                    value={new Date(form.values.period_start)}
                                    onChange={(date) => form.setFieldValue('period_start', date?.getTime() || Date.now())}
                                />
                                <DateInput
                                    label="Period End Date"
                                    placeholder="Select end date"
                                    {...form.getInputProps("period_end")}
                                    radius="md"
                                    leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                    value={new Date(form.values.period_end)}
                                    onChange={(date) => form.setFieldValue('period_end', date?.getTime() || Date.now())}
                                />
                            </Group>
                            <Group grow>
                                <DateInput
                                    label="Payment Date"
                                    placeholder="Select payment date"
                                    {...form.getInputProps("payment_date")}
                                    radius="md"
                                    leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                    value={new Date(form.values.payment_date)}
                                    onChange={(date) => form.setFieldValue('payment_date', date?.getTime() || Date.now())}
                                />
                            </Group>
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Calculator size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Payroll Calculations</Text>
                        </Group>

                        <EmployeeSelector
                            employees={activeEmployees}
                            selectedEmployees={selectedEmployees}
                            onEmployeeToggle={(employeeId) => {
                                setSelectedEmployees(prev =>
                                    prev.includes(employeeId)
                                        ? prev.filter(id => id !== employeeId)
                                        : [...prev, employeeId]
                                )
                            }}
                        />

                        <Paper withBorder radius="md" style={{ overflowX: 'auto' }}>
                            <Table striped>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th>Employee</Table.Th>
                                        <Table.Th>Base Salary</Table.Th>
                                        <Table.Th>Bonuses</Table.Th>
                                        <Table.Th>Deductions</Table.Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {selectedEmployees.length === 0 ? (
                                        <Table.Tr>
                                            <Table.Td colSpan={7} style={{ textAlign: 'center', padding: '2rem' }}>
                                                <Text c="dimmed" size="sm">
                                                    Select employees from the dropdown above to add them to the payroll
                                                </Text>
                                            </Table.Td>
                                        </Table.Tr>
                                    ) : (
                                        selectedEmployees.map(employeeId => {
                                            const employee = employees.data.find(e => e.id === employeeId)
                                            const payrollData = employeePayrollData[employeeId]
                                            if (!employee || !payrollData) return null

                                            return (
                                                <Table.Tr key={employeeId}>
                                                    <Table.Td>
                                                        <Text size="sm" fw={500}>
                                                            {employee.first_name} {employee.last_name}
                                                        </Text>
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <NumberInput
                                                            value={payrollData.base_salary}
                                                            onChange={(value) => updateEmployeePayroll(employeeId, 'base_salary', Number(value) || 0)}
                                                            size="xs"
                                                            min={0}
                                                            decimalScale={2}
                                                            fixedDecimalScale
                                                            thousandSeparator=","
                                                        />
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <NumberInput
                                                            value={payrollData.bonuses}
                                                            onChange={(value) => updateEmployeePayroll(employeeId, 'bonuses', Number(value) || 0)}
                                                            size="xs"
                                                            min={0}
                                                            decimalScale={2}
                                                        />
                                                    </Table.Td>
                                                    <Table.Td>
                                                        <NumberInput
                                                            value={payrollData.deductions}
                                                            onChange={(value) => updateEmployeePayroll(employeeId, 'deductions', Number(value) || 0)}
                                                            size="xs"
                                                            min={0}
                                                            decimalScale={2}
                                                        />
                                                    </Table.Td>
                                                </Table.Tr>
                                            )
                                        })
                                    )}
                                </Table.Tbody>
                            </Table>

                            {selectedEmployees.length > 0 && (
                                <Group justify="space-between" p="md" w='100%' style={{ borderTop: '1px solid var(--mantine-color-gray-2)' }}>
                                    <Text size="sm" fw={600}>Total Payroll Amount:</Text>
                                    <Text size="sm" fw={700} c="green">
                                        {formatter.format(totalAmount)}
                                    </Text>
                                </Group>
                            )}
                        </Paper>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Additional Notes</Text>
                        </Group>

                        <Textarea
                            placeholder="Enter any additional notes about this payroll"
                            {...form.getInputProps("notes")}
                            radius="md"
                            minRows={3}
                        />
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton() {
    const loading = useSelector((state: RootState) => state.data.payrolls.loading)
    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="payroll-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {loading ? 'Saving...' : 'Save Payroll'}
            </Button>
        </Group>
    )
}
function EmployeeSelector(props: {
    employees: employeeStruct[],
    selectedEmployees: string[],
    onEmployeeToggle: (employeeId: string) => void
}) {
    const [searchQuery, setSearchQuery] = useState("")
    const [opened, setOpened] = useState(false)

    const filteredEmployees = props.employees.filter(emp =>
        `${emp.first_name} ${emp.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <Menu opened={opened} onChange={setOpened} position="bottom-start" width={400}>
            <Menu.Target>
                <Button
                    variant="outline"
                    color="gray"
                    size="sm"
                    radius="md"
                    w='100%'
                    my='sm'
                    rightSection={<ChevronDown size={14} />}
                    style={{ fontWeight: 500 }}
                >
                    {props.selectedEmployees.length === 0
                        ? "Select Employees"
                        : `${props.selectedEmployees.length} Employee${props.selectedEmployees.length === 1 ? '' : 's'} Selected`
                    }
                </Button>
            </Menu.Target>
            <Menu.Dropdown>
                <Box p="sm">
                    <TextInput
                        placeholder="Search employees..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.currentTarget.value)}
                        leftSection={<Search size={14} />}
                        size="xs"
                        mb="xs"
                    />
                    <ScrollArea.Autosize mah={300}>
                        <Stack gap="xs">
                            {filteredEmployees.length === 0 ? (
                                <Text size="sm" c="dimmed" ta="center" py="md">
                                    No employees found
                                </Text>
                            ) : (
                                filteredEmployees.map(employee => (
                                    <Group
                                        key={employee.id}
                                        style={{ cursor: 'pointer' }}
                                        onClick={() => props.onEmployeeToggle(employee.id)}
                                    >
                                        <Checkbox
                                            checked={props.selectedEmployees.includes(employee.id)}
                                            onChange={() => props.onEmployeeToggle(employee.id)}
                                            size="xs"
                                        />
                                        <Text size="sm" fw={500}>
                                            {employee.first_name} {employee.last_name}
                                        </Text>
                                    </Group>
                                ))
                            )}
                        </Stack>
                    </ScrollArea.Autosize>
                </Box>
            </Menu.Dropdown>
        </Menu>
    )
}

export default function PayrollFormWithFooter({ payrollId, close }: Props) {
    return {
        content: <PayrollForm payrollId={payrollId} close={close} />,
        footer: <SubmitButton />
    }
}