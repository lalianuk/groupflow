import { useDrawer } from '../shell/drawerStack'
import { useSelector, useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { RootState } from '@/redux/store'
import { hasEditAccess } from '@/lib/auth/authorization'
import { useEffect, useMemo, useRef } from 'react'
import EmployeeFormWithFooter from './employeeForm'
import { employeeStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import CompanyView from '../companies/companyView'
import { getCompanyList, getEmployeeList } from '@/lib/IO'
import { Stack, Text, Group, Box, Button, Badge } from '@mantine/core'
import { generateCompanyPDF } from '@/lib/pdfExport/companyPDF'
import Loading from '@/components/ui/loading'
import {
    User, Mail, Phone, MapPin, Building, Calendar, DollarSign,
    CreditCard, Briefcase, FileText, ExternalLink, Building2
} from 'lucide-react'

const formatter = currencyFormatter(currencyTypes.AED)

export default function EmployeeView({employeeId}: {employeeId: string}) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        employees: false,
        company: false
    })

    const employees = useSelector((state: RootState) => state.data.employees)
    const companies = useSelector((state: RootState) => state.data.companies)

    const employee : employeeStruct | undefined = useMemo(() => {
        return employees.data.find(e => e.id === employeeId)
    }, [employees.data, employeeId])

    const canEdit = useMemo(() => hasEditAccess('employees'), [])
    const monthsOfService = useMemo(() => {
        if (!employee) return 0
        const joinDate = new Date(employee.join_date)
        const leaveDate = employee.leave_date ? new Date(employee.leave_date) : new Date()
        const months = (leaveDate.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 30)
        return months
    }, [employee])

    useEffect(() => {
        if (!employees.didFetch && !fetchingRef.current.employees) {
            fetchingRef.current.employees = true
            getEmployeeList().then((data) => {
                dispatch(dataStore.setEmployees(data))
                fetchingRef.current.employees = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.company) {
            fetchingRef.current.company = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.company = false
            })
        }
    }, [employees.didFetch, companies.didFetch, fetchingRef, dispatch])

    if (!employees.didFetch || fetchingRef.current.employees) {
        return <Loading />
    }

    if (!employee) return null

    const joinDate = new Date(employee.join_date)
    const leaveDate = employee.leave_date ? new Date(employee.leave_date) : null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <User size={24} className="text-muted-foreground" />
                        <Text size="xl" fw={700}>{employee.first_name} {employee.last_name}</Text>
                        <Badge
                            variant="outline"
                            color={employee.is_active ? 'green' : 'red'}
                            radius="md"
                        >
                            {employee.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                    </Group>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = EmployeeFormWithFooter({
                                        employeeId: employee.id,
                                        close: () => closeDrawer(stack.length)
                                    })
                                    pushDrawer({content, footer})
                                }}
                                ml="auto"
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
                        <Briefcase size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Employment Details</Text>
                    </Group>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Briefcase size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Position:</Text>
                        <Text size="sm">{employee.position}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Building size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Department:</Text>
                        <Text size="sm">{employee.department || 'N/A'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Employer:</Text>
                        <Group
                            gap="xs"
                            className="hover:bg-gray-50 cursor-pointer rounded"
                            onClick={() => {
                                const company = companies.data
                                    .find((company) => company.id === employee.company.id)!
                                pushDrawer({
                                    content: <CompanyView companyId={company.id} />,
                                    exportOverview: () => generateCompanyPDF(company)
                                })
                            }}
                        >
                            <Text size="sm">
                                {employee.company.name}
                            </Text>
                            <ExternalLink size={14} className="text-gray-400" />
                        </Group>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Join Date:</Text>
                        <Text size="sm">{joinDate.toISOString().split('T')[0]}</Text>
                    </Group>
                    {leaveDate && (
                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Leave Date:</Text>
                            <Text size="sm">{leaveDate.toISOString().split('T')[0]}</Text>
                        </Group>
                    )}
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
                        <Text size="sm" fw={500} w={120}>Monthly Salary:</Text>
                        <Text size="sm">{formatter.format(employee.monthly_salary)}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Annual Salary:</Text>
                        <Text size="sm">{formatter.format(employee.monthly_salary * 12)}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Total Earned (Est.):</Text>
                        <Text size="sm">{formatter.format(employee.monthly_salary * monthsOfService)}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <Phone size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Contact Information</Text>
                    </Group>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Mail size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Email:</Text>
                        <Text size="sm">{employee.email || 'N/A'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Phone size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Phone:</Text>
                        <Text size="sm">{employee.phone || 'N/A'}</Text>
                    </Group>
                    <Group gap="xs" align="start">
                        <MapPin size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Address:</Text>
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxWidth: '60%' }}>
                            {employee.address || 'N/A'}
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
                        <CreditCard size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Banking Information</Text>
                    </Group>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <CreditCard size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Bank Name:</Text>
                        <Text size="sm">{employee.bank_name || 'N/A'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <CreditCard size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>IBAN:</Text>
                        <Text size="sm">{employee.bank_iban || 'N/A'}</Text>
                    </Group>
                </Stack>
            </Box>

            {employee.notes && (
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
                        {employee.notes}
                    </Text>
                </Box>
            )}
        </Stack>
    )
}