import { IconSearch } from '@tabler/icons-react'
import { invoiceStruct, projectStruct } from "@/lib/interface"
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { useDrawer } from "@/components/portal/shell/drawerStack"
import InvoiceView from "../invoice/invoiceView"
import ContactView from "../contact/contactView"
import ProjectFormWithFooter from "./projectForm"
import { generateContactSOA } from "@/lib/pdfExport/contactSOA"
import { generateContactPDF } from "@/lib/pdfExport/contactPDF"
import { generateInvoicePDF } from "@/lib/pdfExport/invoicePDF"
import CompanyView from "../companies/companyView"
import { generateCompanyPDF } from "@/lib/pdfExport/companyPDF"
import { generateProjectPDF } from "@/lib/pdfExport/projectPDF"
import TankView from "../tanks/tankView"
import { generateTankPDF } from "@/lib/pdfExport/tankPDF"
import { hasEditAccess } from "@/lib/auth/authorization"
import { currencyFormatter, numberFormatter } from "@/lib/utils"
import { currencyTypes } from "@/lib/interface"
import { Th } from '@/components/ui/table'
import Loading from "@/components/ui/loading"
import {
    useEffect, useState, memo, useCallback, useMemo, useRef
} from "react"
import {
    Box, Text, Group, Stack, Table, Badge, Button, TextInput, rem
} from "@mantine/core"
import {
    getCompanyList, getContactList, getInvoiceList,
    getPaymentList, getProjectList, getTankList
} from "@/lib/IO"
import {
    Calendar, Receipt, DollarSign, Info, ExternalLink, CircleUser,
    Target, Clock, FolderKanban, FileText, Building2, Cylinder
} from 'lucide-react'

const formatter = currencyFormatter(currencyTypes.AED)

const ProjectView = memo(({ projectId }: { projectId: string }) => {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        companies: false,
        projects: false,
        sales: false,
        purchases: false,
        tanks: false,
        contacts: false,
        payments: false
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const projects = useSelector((state: RootState) => state.data.projects)
    const companies = useSelector((state: RootState) => state.data.companies)
    const tanks = useSelector((state: RootState) => state.data.tanks)
    const payments = useSelector((state: RootState) => state.data.payments)

    const canEdit = useMemo(() => hasEditAccess('projects'), [])
    const project = useMemo(() => projects.data.find(p => p.id === projectId), [projectId, projects.data])

    const projectInvoices = useMemo(() =>
        [...sales.data, ...purchases.data].filter(inv => Object.keys(inv.project_allocations).includes(project?.id!)),
        [sales.data, purchases.data, project?.id]
    )
    const linkedProjectsData = useMemo(() =>
        project?.linked_projects?.map(id => {
            const linkedProject = projects.data.find(p => p.id === id)
            const linkedInvoices = [...sales.data, ...purchases.data]
                .filter(inv => Object.keys(inv.project_allocations).includes(id))
            return linkedProject ? { project: linkedProject, invoices: linkedInvoices } : null
        }).filter((data): data is NonNullable<typeof data> => data !== null) || [],
        [project?.linked_projects, projects.data, sales.data, purchases.data]
    )

    useEffect(() => {
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!sales.didFetch && !fetchingRef.current.sales) {
            fetchingRef.current.sales = true
            getInvoiceList('sale').then((data) => {
                dispatch(dataStore.setSales(data))
                fetchingRef.current.sales = false
            })
        }
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
    }, [
        contacts, sales, purchases, projects, companies, tanks, payments, fetchingRef, dispatch
    ])

    const calculateProjectFinancials = useCallback((projectInvoices: invoiceStruct[]) => ({
        totalSales: projectInvoices
            .filter(inv => inv.type === 'sale')
            .reduce((sum, inv) => sum + inv.amount, 0),
        totalPurchases: projectInvoices
            .filter(inv => inv.type === 'purchase')
            .reduce((sum, inv) => sum + inv.amount, 0),
        paidSales: projectInvoices
            .filter(inv => inv.type === 'sale')
            .reduce((sum, inv) => sum + inv.paid, 0),
        paidPurchases: projectInvoices
            .filter(inv => inv.type === 'purchase')
            .reduce((sum, inv) => sum + inv.paid, 0),
    }), [])

    const financials = useMemo(() =>
        calculateProjectFinancials(projectInvoices),
        [projectInvoices, calculateProjectFinancials]
    )

    const netProfit = useMemo(() =>
        financials.totalSales - financials.totalPurchases,
        [financials]
    )

    const uniqueContacts = useMemo(() => {
        const contactIds = [...new Set(projectInvoices.map(inv => inv.contact_id))]
        return contactIds.map(id => contacts.data.find(contact => contact.id === id)).filter(Boolean)
    }, [projectInvoices, contacts.data])

    const [contactsSortBy, setContactsSortBy] = useState<'name' | 'type' | 'totalBusiness' | 'outstanding'>('name')
    const [contactsReverseSortDirection, setContactsReverseSortDirection] = useState(false)
    const [searchContacts, setSearchContacts] = useState('')

    const [linkedSortBy, setLinkedSortBy] = useState<'number' | 'name' | 'status' | 'profit'>('number')
    const [linkedReverseSortDirection, setLinkedReverseSortDirection] = useState(false)
    const [searchLinked, setSearchLinked] = useState('')

    const [invoicesSortBy, setInvoicesSortBy] = useState<'number' | 'date' | 'type' | 'party' | 'amount'>('date')
    const [invoicesReverseSortDirection, setInvoicesReverseSortDirection] = useState(true)
    const [searchInvoices, setSearchInvoices] = useState('')

    const [tanksSortBy, setTanksSortBy] = useState<'number' | 'type' | 'status' | 'capacity'>('number')
    const [tanksReverseSortDirection, setTanksReverseSortDirection] = useState(false)
    const [searchTanks, setSearchTanks] = useState('')

    const filterData = useCallback((data: any[], search: string, keys: string[]) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            keys.some(key => String(item[key]).toLowerCase().includes(query))
        )
    }, [])

    const sortData = useCallback((data: any[], sortBy: string, reversed: boolean, search: string, keys: string[]) => {
        const sortedData = [...data].sort((a, b) => {
            if (typeof a[sortBy] === 'number') {
                return reversed ? b[sortBy] - a[sortBy] : a[sortBy] - b[sortBy]
            }
            return reversed
                ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                : String(a[sortBy]).localeCompare(String(b[sortBy]))
        })
        return filterData(sortedData, search, keys)
    }, [filterData])

    const sortedContacts = useMemo(() => {
        const contactsWithTotals = uniqueContacts.map(contact => {
            const contactInvoices = projectInvoices.filter(inv => inv.contact_id === contact?.id)
            const totalBusiness = contactInvoices.reduce((sum, inv) => sum + inv.amount, 0)
            const paid = contactInvoices.reduce((sum, inv) => sum + inv.paid, 0)
            const outstanding = totalBusiness - paid
            return { ...contact, totalBusiness, outstanding }
        })
        return sortData(
            contactsWithTotals,
            contactsSortBy,
            contactsReverseSortDirection,
            searchContacts,
            ['name', 'type', 'totalBusiness', 'outstanding']
        )
    }, [uniqueContacts, projectInvoices, contactsSortBy, contactsReverseSortDirection, searchContacts, sortData])

    const linkedFinancials = useMemo(() => ({
        totalSales: linkedProjectsData.reduce((sum, { project: linkedProject, invoices }) =>
            sum + invoices.filter(inv => inv.type === 'sale')
                .reduce((invSum, inv) => invSum + inv.project_allocations[linkedProject.id!], 0), 0),
        totalPurchases: linkedProjectsData.reduce((sum, { project: linkedProject, invoices }) =>
            sum + invoices.filter(inv => inv.type === 'purchase')
                .reduce((invSum, inv) => invSum + inv.project_allocations[linkedProject.id!], 0), 0)
    }), [linkedProjectsData])

    const operationalProfit = useMemo(() =>
        (financials.totalSales + linkedFinancials.totalSales) -
        (financials.totalPurchases + linkedFinancials.totalPurchases),
        [financials, linkedFinancials]
    )

    const tankStorageCosts = useMemo(() => {
        if (!project?.tanks || !tanks.data) return 0

        const projectDurationMonths = (
            (new Date(project.end).getFullYear() - new Date(project.start).getFullYear()) * 12 +
            (new Date(project.end).getMonth() - new Date(project.start).getMonth()) +
            (new Date(project.end).getDate() > new Date(project.start).getDate() ? 1 : 0)
        )

        return project.tanks.reduce((total, tankId) => {
            const tank = tanks.data.find(t => t.id === tankId)
            if (!tank) return total

            const monthlyRate = tank.cost_per_cbm * tank.capacity_service
            return total + (monthlyRate * projectDurationMonths)
        }, 0)
    }, [project?.tanks, project?.start, project?.end, tanks.data])

    const operationalProfitAfterStorage = useMemo(() =>
        operationalProfit - tankStorageCosts,
        [operationalProfit, tankStorageCosts]
    )

    const company = companies.data.find(c => c.id === project?.company)

    const sortedTanks = useMemo(() => {
        if (!project?.tanks || !tanks.data) return []
        const projectTanks = tanks.data.filter(tank => project.tanks?.includes(tank?.id!))
        return sortData(
            projectTanks,
            tanksSortBy,
            tanksReverseSortDirection,
            searchTanks,
            ['number', 'type', 'status', 'capacity_total']
        )
    }, [project?.tanks, tanks.data, tanksSortBy, tanksReverseSortDirection, searchTanks, sortData])

    const projectDuration = useMemo(() => {
        if (!project) return { months: 0, days: 0 }

        const start = new Date(project.start)
        const end = new Date(project.end)

        const months = (
            (end.getFullYear() - start.getFullYear()) * 12 +
            (end.getMonth() - start.getMonth()) +
            (end.getDate() > start.getDate() ? 1 : 0)
        )

        const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

        return { months, days }
    }, [project])

    if (!project) return null

    if (Object.values(fetchingRef.current).some(value => value) || !projects.didFetch) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Text size="xl" fw={700}>{project.name}</Text>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = ProjectFormWithFooter({
                                        projectId: project.id,
                                        project,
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
                        <Info size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Project Information</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color="indigo"
                        radius="md"
                    >
                        {project.status}
                    </Badge>
                </Group>
                <Stack gap="md">
                    {company && (
                        <Group gap="xs" align="center" wrap="nowrap">
                            <Building2 size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Company:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    pushDrawer({
                                        content: <CompanyView companyId={company.id}/>,
                                        exportOverview: () => generateCompanyPDF(company)
                                    })
                                }}
                            >
                                <Text size="sm">{company.name}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    )}
                    <Group gap="xs" align="center">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Project Number:</Text>
                        <Text size="sm">{project.number}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Target size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Type:</Text>
                        <Text size="sm">{project.type}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Start Date:</Text>
                        <Text size="sm">{new Date(project.start).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>End Date:</Text>
                        <Text size="sm">{new Date(project.end).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Duration:</Text>
                        <Text size="sm">{projectDuration.months} months ({projectDuration.days} days)</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <FileText size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Notes:</Text>
                        <Text size="sm" style={{ flex: 1 }}>{project.notes}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <DollarSign size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Financial Summary</Text>
                </Group>
                <Table verticalSpacing="xs">
                    <Table.Tbody>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={500}>Total Sales</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm">
                                    {financials.totalSales < 0
                                        ? `(${formatter.format(Math.abs(financials.totalSales))})`
                                        : formatter.format(financials.totalSales)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={500}>Total Purchases</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm">
                                    {financials.totalPurchases < 0
                                        ? `(${formatter.format(Math.abs(financials.totalPurchases))})`
                                        : formatter.format(financials.totalPurchases)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={600}>Net Profit (project)</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm" fw={600}>
                                    {netProfit < 0
                                        ? `(${formatter.format(Math.abs(netProfit))})`
                                        : formatter.format(netProfit)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={500}>Sales (linked projects)</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm">
                                    {linkedFinancials.totalSales < 0
                                        ? `(${formatter.format(Math.abs(linkedFinancials.totalSales))})`
                                        : formatter.format(linkedFinancials.totalSales)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={500}>Purchases (linked projects)</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm">
                                    {linkedFinancials.totalPurchases < 0
                                        ? `(${formatter.format(Math.abs(linkedFinancials.totalPurchases))})`
                                        : formatter.format(linkedFinancials.totalPurchases)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={600}>Net Profit (Operation)</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm" fw={600}>
                                    {operationalProfit < 0
                                        ? `(${formatter.format(Math.abs(operationalProfit))})`
                                        : formatter.format(operationalProfit)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={500}>Storage Costs</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm">
                                    {tankStorageCosts < 0
                                        ? `(${formatter.format(Math.abs(tankStorageCosts))})`
                                        : formatter.format(tankStorageCosts)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td>
                                <Text size="sm" fw={600}>Net Profit (After Storage)</Text>
                            </Table.Td>
                            <Table.Td align="right">
                                <Text size="sm" fw={600}>
                                    {operationalProfitAfterStorage < 0
                                        ? `(${formatter.format(Math.abs(operationalProfitAfterStorage))})`
                                        : formatter.format(operationalProfitAfterStorage)
                                    }
                                </Text>
                            </Table.Td>
                        </Table.Tr>
                    </Table.Tbody>
                </Table>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <CircleUser size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Project Contacts</Text>
                </Group>

                <TextInput
                    placeholder="Search contacts..."
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={searchContacts}
                    onChange={(e) => setSearchContacts(e.currentTarget.value)}
                    size="xs"
                    mb="sm"
                    radius="md"
                />

                <Table>
                    <Table.Thead>
                        <Table.Tr>
                            <Th
                                sorted={contactsSortBy === 'name'}
                                reversed={contactsReverseSortDirection}
                                onSort={() => {
                                    setContactsSortBy('name')
                                    setContactsReverseSortDirection(contactsSortBy === 'name' ? !contactsReverseSortDirection : false)
                                }}
                            >
                                Name
                            </Th>
                            <Th
                                sorted={contactsSortBy === 'type'}
                                reversed={contactsReverseSortDirection}
                                onSort={() => {
                                    setContactsSortBy('type')
                                    setContactsReverseSortDirection(contactsSortBy === 'type' ? !contactsReverseSortDirection : false)
                                }}
                            >
                                Type
                            </Th>
                            <Th
                                sorted={contactsSortBy === 'totalBusiness'}
                                reversed={contactsReverseSortDirection}
                                onSort={() => {
                                    setContactsSortBy('totalBusiness')
                                    setContactsReverseSortDirection(contactsSortBy === 'totalBusiness' ? !contactsReverseSortDirection : false)
                                }}
                            >
                                Total Business
                            </Th>
                            <Th
                                sorted={contactsSortBy === 'outstanding'}
                                reversed={contactsReverseSortDirection}
                                onSort={() => {
                                    setContactsSortBy('outstanding')
                                    setContactsReverseSortDirection(contactsSortBy === 'outstanding' ? !contactsReverseSortDirection : false)
                                }}
                            >
                                Outstanding
                            </Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {sortedContacts.map(contact => (
                            <Table.Tr
                                key={contact.id}
                                className="hover:bg-gray-50 cursor-pointer"
                                onClick={() => {
                                    pushDrawer({
                                        content: <ContactView contactId={contact.id} />,
                                        exportOverview: () => generateContactPDF(contact),
                                        exportSOA: () => generateContactSOA(contact)
                                    })
                                }}
                            >
                                <Table.Td>
                                    <Group gap="xs" wrap="nowrap">
                                        <ExternalLink size={14} className="text-gray-400" />
                                        {contact.name}
                                    </Group>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm">
                                        {contact.type.charAt(0).toUpperCase() + contact.type.slice(1)}
                                    </Text>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm" ta='right'>
                                        {`AED ${numberFormatter(contact.totalBusiness)}`}
                                    </Text>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm" ta='right'>
                                        {`AED ${numberFormatter(contact.outstanding)}`}
                                    </Text>
                                </Table.Td>
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            </Box>

            {linkedProjectsData.length > 0 && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <FolderKanban size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Linked Projects</Text>
                    </Group>

                    <TextInput
                        placeholder="Search linked projects..."
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        value={searchLinked}
                        onChange={(e) => setSearchLinked(e.currentTarget.value)}
                        size="xs"
                        mb="sm"
                        radius="md"
                    />

                    <Table>
                        <Table.Thead>
                            <Table.Tr>
                                <Th
                                    sorted={linkedSortBy === 'number'}
                                    reversed={linkedReverseSortDirection}
                                    onSort={() => {
                                        setLinkedSortBy('number')
                                        setLinkedReverseSortDirection(linkedSortBy === 'number' ? !linkedReverseSortDirection : false)
                                    }}
                                >
                                    Number
                                </Th>
                                <Th
                                    sorted={linkedSortBy === 'name'}
                                    reversed={linkedReverseSortDirection}
                                    onSort={() => {
                                        setLinkedSortBy('name')
                                        setLinkedReverseSortDirection(linkedSortBy === 'name' ? !linkedReverseSortDirection : false)
                                    }}
                                >
                                    Name
                                </Th>
                                <Th
                                    sorted={linkedSortBy === 'status'}
                                    reversed={linkedReverseSortDirection}
                                    onSort={() => {
                                        setLinkedSortBy('status')
                                        setLinkedReverseSortDirection(linkedSortBy === 'status' ? !linkedReverseSortDirection : false)
                                    }}
                                >
                                    Status
                                </Th>
                                <Th
                                    sorted={linkedSortBy === 'profit'}
                                    reversed={linkedReverseSortDirection}
                                    onSort={() => {
                                        setLinkedSortBy('profit')
                                        setLinkedReverseSortDirection(linkedSortBy === 'profit' ? !linkedReverseSortDirection : false)
                                    }}
                                >
                                    Net Profit
                                </Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {sortData(
                                linkedProjectsData.map(({ project: linkedProject, invoices }) => {
                                    const linkedFinancials = calculateProjectFinancials(invoices)
                                    const profit = linkedFinancials.totalSales - linkedFinancials.totalPurchases
                                    return {
                                        ...linkedProject,
                                        profit
                                    }
                                }),
                                linkedSortBy,
                                linkedReverseSortDirection,
                                searchLinked,
                                ['number', 'name', 'type', 'status']
                            ).map((project) => (
                                <Table.Tr
                                    key={project.id}
                                    className="hover:bg-gray-50 cursor-pointer"
                                    onClick={() => {
                                        pushDrawer({
                                            content: <ProjectView projectId={project.id} />,
                                            exportOverview: () => generateProjectPDF(project)
                                        })
                                    }}
                                >
                                    <Table.Td>
                                        <Group gap="xs">
                                            <ExternalLink size={14} className="text-gray-400" />
                                            {project.number}
                                        </Group>
                                    </Table.Td>
                                    <Table.Td>{project.name}</Table.Td>
                                    <Table.Td>{status}</Table.Td>
                                    <Table.Td>
                                        <Text size="sm" ta='right'>
                                            {`AED ${numberFormatter(project.profit)}`}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </Box>
            )}

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Receipt size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Project Invoices</Text>
                </Group>

                <TextInput
                    placeholder="Search invoices..."
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={searchInvoices}
                    onChange={(e) => setSearchInvoices(e.currentTarget.value)}
                    size="xs"
                    mb="sm"
                    radius="md"
                />

                <Table>
                    <Table.Thead>
                        <Table.Tr>
                            <Th
                                sorted={invoicesSortBy === 'number'}
                                reversed={invoicesReverseSortDirection}
                                onSort={() => {
                                    setInvoicesSortBy('number')
                                    setInvoicesReverseSortDirection(invoicesSortBy === 'number' ? !invoicesReverseSortDirection : false)
                                }}
                            >
                                Number
                            </Th>
                            <Th
                                sorted={invoicesSortBy === 'date'}
                                reversed={invoicesReverseSortDirection}
                                onSort={() => {
                                    setInvoicesSortBy('date')
                                    setInvoicesReverseSortDirection(invoicesSortBy === 'date' ? !invoicesReverseSortDirection : false)
                                }}
                            >
                                Date
                            </Th>
                            <Th
                                sorted={invoicesSortBy === 'party'}
                                reversed={invoicesReverseSortDirection}
                                onSort={() => {
                                    setInvoicesSortBy('party')
                                    setInvoicesReverseSortDirection(invoicesSortBy === 'party' ? !invoicesReverseSortDirection : false)
                                }}
                            >
                                Contact
                            </Th>
                            <Th
                                sorted={invoicesSortBy === 'amount'}
                                reversed={invoicesReverseSortDirection}
                                onSort={() => {
                                    setInvoicesSortBy('amount')
                                    setInvoicesReverseSortDirection(invoicesSortBy === 'amount' ? !invoicesReverseSortDirection : false)
                                }}
                            >
                                Amount
                            </Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {sortData(projectInvoices, invoicesSortBy, invoicesReverseSortDirection, searchInvoices,
                            ['number', 'date', 'type', 'party', 'amount']
                        ).map((invoice: invoiceStruct) => {
                            const contact = contacts.data.find(c => c.id === invoice.contact_id)
                            return (
                                <Table.Tr
                                    key={invoice.id}
                                    className="hover:bg-gray-50 cursor-pointer"
                                    onClick={() => {
                                        pushDrawer({
                                            content: <InvoiceView invoiceId={invoice.id} hide />,
                                            exportOverview: () => generateInvoicePDF(invoice)
                                        })
                                    }}
                                >
                                    <Table.Td>
                                        <Group gap="xs" wrap="nowrap">
                                            <ExternalLink size={14} className="text-gray-400" />
                                            {invoice.number}
                                        </Group>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm" style={{ whiteSpace: 'nowrap' }}>
                                            {new Date(invoice.date).toISOString().split('T')[0]}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>{contact?.name || '-'}</Table.Td>
                                    <Table.Td>
                                        <Text size="sm" ta='right' style={{ whiteSpace: 'nowrap' }}>
                                            {`AED ${numberFormatter(invoice.project_allocations[project.id!])}`}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                            )
                        })}
                    </Table.Tbody>
                </Table>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Cylinder size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Project Tanks</Text>
                </Group>

                <TextInput
                    placeholder="Search tanks..."
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={searchTanks}
                    onChange={(e) => setSearchTanks(e.currentTarget.value)}
                    size="xs"
                    mb="sm"
                    radius="md"
                />

                <Table>
                    <Table.Thead>
                        <Table.Tr>
                            <Th
                                sorted={tanksSortBy === 'number'}
                                reversed={tanksReverseSortDirection}
                                onSort={() => {
                                    setTanksSortBy('number')
                                    setTanksReverseSortDirection(tanksSortBy === 'number' ? !tanksReverseSortDirection : false)
                                }}
                            >
                                Number
                            </Th>
                            <Th
                                sorted={tanksSortBy === 'type'}
                                reversed={tanksReverseSortDirection}
                                onSort={() => {
                                    setTanksSortBy('type')
                                    setTanksReverseSortDirection(tanksSortBy === 'type' ? !tanksReverseSortDirection : false)
                                }}
                            >
                                Type
                            </Th>
                            <Th
                                sorted={tanksSortBy === 'status'}
                                reversed={tanksReverseSortDirection}
                                onSort={() => {
                                    setTanksSortBy('status')
                                    setTanksReverseSortDirection(tanksSortBy === 'status' ? !tanksReverseSortDirection : false)
                                }}
                            >
                                Status
                            </Th>
                            <Th
                                sorted={tanksSortBy === 'capacity'}
                                reversed={tanksReverseSortDirection}
                                onSort={() => {
                                    setTanksSortBy('capacity')
                                    setTanksReverseSortDirection(tanksSortBy === 'capacity' ? !tanksReverseSortDirection : false)
                                }}
                            >
                                Capacity (CBM)
                            </Th>
                            <Table.Th>Monthly Rate</Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {sortedTanks.map((tank) => (
                            <Table.Tr
                                key={tank.id}
                                className="hover:bg-gray-50 cursor-pointer"
                                onClick={() => {
                                    pushDrawer({
                                        content: <TankView tankId={tank.id} />,
                                        exportOverview: () => generateTankPDF(tank)
                                    })
                                }}
                            >
                                <Table.Td>
                                    <Group gap="xs">
                                        <ExternalLink size={14} className="text-gray-400" />
                                        <Text size="sm">{tank.number}</Text>
                                    </Group>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm">
                                        {tank.type.charAt(0).toUpperCase() + tank.type.slice(1)}
                                    </Text>
                                </Table.Td>
                                <Table.Td>
                                    <Badge
                                        variant="outline"
                                        color={
                                            tank.status === 'empty' || tank.status === 'inactive' ? 'red' :
                                            tank.status === 'filled' ? 'green' :
                                            tank.status === 'partial' ? 'yellow' : 'blue'
                                        }
                                        radius="md"
                                    >
                                        {tank.status}
                                    </Badge>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm" ta="right">
                                        {tank.capacity_total.toLocaleString()}
                                    </Text>
                                </Table.Td>
                                <Table.Td>
                                    <Text size="sm" ta="right">
                                        {formatter.format(tank.cost_per_cbm * tank.capacity_service)}
                                    </Text>
                                </Table.Td>
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            </Box>
        </Stack>
    )
})

ProjectView.displayName = 'ProjectView'
export default ProjectView