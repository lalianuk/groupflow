import { useForm } from "@mantine/form"
import { RootState } from "@/redux/store"
import { useSelector, useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { useEffect, useMemo, useRef } from "react"
import { Employee } from "@prisma/client"
import { DateInput } from '@mantine/dates'
import { insertEmployee, updateEmployee, getCompanyList } from "@/lib/IO"
import {
    Box, Button, Group, Stack, TextInput, Select, Textarea, Text, NumberInput
} from "@mantine/core"
import {
    User, Mail, Phone, MapPin, Building, CreditCard, Save, Calendar, NotebookPen
} from 'lucide-react'

interface Props {
    employeeId?: string
    close: () => void
}

function EmployeeForm({ employeeId, close }: Props) {

    const dispatch = useDispatch()

    const employees = useSelector((state: RootState) => state.data.employees)
    const companies = useSelector((state: RootState) => state.data.companies)
    const employee = useMemo(() => {
        if (!employeeId) return null
        return employees.data.find(e => e.id === employeeId)
    }, [employeeId, employees.data])

    const fetchingRef = useRef({
        companies: false,
    })

    useEffect(() => {
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
    }, [companies, fetchingRef, dispatch])

    const form = useForm<Employee & { company_id?: string }>({
        initialValues: {
            id: employee?.id || "",
            first_name: employee?.first_name || "",
            last_name: employee?.last_name || "",
            email: employee?.email || "",
            phone: employee?.phone || "",
            position: employee?.position || "",
            department: employee?.department || "",
            monthly_salary: employee?.monthly_salary || 0,
            join_date: employee ? new Date(employee.join_date) : new Date(),
            leave_date: employee?.leave_date ? new Date(employee.leave_date) : null,
            is_active: employee?.is_active ?? true,
            address: employee?.address || "",
            bank_iban: employee?.bank_iban || "",
            bank_name: employee?.bank_name || "",
            notes: employee?.notes || "",
            company_id: employee?.company_id || ""
        },
        validate: {
            first_name: (value) => (value ? null : "First name is required"),
            position: (value) => (value ? null : "Position is required"),
            monthly_salary: (value) => (value >= 0 ? null : "Monthly salary must be greater than 0"),
            email: (value) => {
                if (!value) return "Email is required"
                return /^\S+@\S+$/.test(value) ? null : "Invalid email format"
            },
            company_id: (value) => (value ? null : "Company is required"),
        },
    })

    const handleSubmit = (values: Employee) => {
        const finalize = () => {
            dispatch(dataStore.refreshData())
            close()
            form.reset()
            dispatch(dataStore.employeesLoaded())
        }

        dispatch(dataStore.employeesLoading())

        if (employeeId) {
            updateEmployee(values).then(() => finalize())
        } else {
            insertEmployee(values).then(() => finalize())
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <User size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {employee ? "Edit Employee" : "New Employee"}
                    </Text>
                </Group>
            </Box>

            <form id="employee-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <User size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Basic Information</Text>
                        </Group>

                        <Stack gap="md">
                            <Group grow>
                                <TextInput
                                    label="First Name"
                                    placeholder="Enter first name"
                                    {...form.getInputProps("first_name")}
                                    radius="md"
                                />
                                <TextInput
                                    label="Last Name"
                                    placeholder="Enter last name"
                                    {...form.getInputProps("last_name")}
                                    radius="md"
                                />
                            </Group>
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Building size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Position & Employment</Text>
                        </Group>

                        <Stack gap="md">
                            <Group grow>
                                <TextInput
                                    label="Position"
                                    placeholder="Enter job position"
                                    {...form.getInputProps("position")}
                                    radius="md"
                                />
                                <TextInput
                                    label="Department"
                                    placeholder="Enter department"
                                    {...form.getInputProps("department")}
                                    radius="md"
                                />
                            </Group>
                            <Select
                                label="Company"
                                placeholder="Select company"
                                data={companies.data.map(company => ({
                                    value: company.id,
                                    label: company.name
                                }))}
                                {...form.getInputProps("company_id")}
                                radius="md"
                                searchable
                                clearable
                                leftSection={<Building size={16} className="text-muted-foreground" />}
                            />
                            <Group grow>
                                <DateInput
                                    label="Join Date"
                                    placeholder="Select join date"
                                    {...form.getInputProps("join_date")}
                                    radius="md"
                                    required
                                    leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                />
                                <DateInput
                                    label="Leave Date"
                                    placeholder="Select leave date (if applicable)"
                                    {...form.getInputProps("leave_date")}
                                    radius="md"
                                    clearable
                                    leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                />
                            </Group>
                            <NumberInput
                                label="Monthly Salary (AED)"
                                placeholder="Enter monthly salary"
                                {...form.getInputProps("monthly_salary")}
                                radius="md"
                                required
                                min={0}
                                decimalScale={2}
                                fixedDecimalScale
                                thousandSeparator=","
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Phone size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Contact Information</Text>
                        </Group>

                        <Stack gap="md">
                            <Group grow>
                                <TextInput
                                    label="Email"
                                    placeholder="Enter email address"
                                    {...form.getInputProps("email")}
                                    radius="md"
                                    leftSection={<Mail size={16} className="text-muted-foreground" />}
                                />
                                <TextInput
                                    label="Phone"
                                    placeholder="Enter phone number"
                                    {...form.getInputProps("phone")}
                                    radius="md"
                                    leftSection={<Phone size={16} className="text-muted-foreground" />}
                                />
                            </Group>
                            <TextInput
                                label="Address"
                                placeholder="Enter home address"
                                {...form.getInputProps("address")}
                                radius="md"
                                leftSection={<MapPin size={16} className="text-muted-foreground" />}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <CreditCard size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Banking Information</Text>
                        </Group>

                        <Stack gap="md">
                            <Group grow>
                                <TextInput
                                    label="Bank IBAN"
                                    placeholder="Enter bank IBAN"
                                    {...form.getInputProps("bank_iban")}
                                    radius="md"
                                />
                                <TextInput
                                    label="Bank Name"
                                    placeholder="Enter bank name"
                                    {...form.getInputProps("bank_name")}
                                    radius="md"
                                />
                            </Group>
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <NotebookPen size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Notes</Text>
                        </Group>

                        <Textarea
                            placeholder="Enter any additional notes about the employee"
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
    const loading = useSelector((state: RootState) => state.data.employees.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="employee-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {loading ? 'Saving...' : 'Save Employee'}
            </Button>
        </Group>
    )
}

export default function EmployeeFormWithFooter({ employeeId, close }: Props) {
    return {
        content: <EmployeeForm
            employeeId={employeeId}
            close={close}
        />,
        footer: <SubmitButton />
    }
}