import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDrawer } from '../shell/drawerStack'
import ContactView from '../contact/contactView'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import PaymentView from '../payments/paymentView'
import InvoiceFormWithFooter from './invoiceForm'
import InvoiceTransactionWithFooter from './invoiceTransaction'
import { dataStore } from '@/redux/dataSlice'
import { TextInput, rem } from '@mantine/core'
import CompanyView from '@/components/portal/companies/companyView'
import ProjectView from '../projects/projectView'
import { generateContactPDF } from '@/lib/pdfExport/contactPDF'
import { generateContactSOA } from '@/lib/pdfExport/contactSOA'
import { generatePaymentPDF } from '@/lib/pdfExport/paymentPDF'
import TankView from '../tanks/tankView'
import { generateCompanyPDF } from '@/lib/pdfExport/companyPDF'
import { generateProjectPDF } from '@/lib/pdfExport/projectPDF'
import { hasEditAccess } from '@/lib/auth/authorization'
import { numberFormatter, currencyFormatter } from '@/lib/utils'
import { Box, Text, Group, Stack, Table, Button, Badge } from "@mantine/core"
import { currencyTypes, invoiceStatusTypes, invoiceStruct, paymentStruct } from "@/lib/interface"
import { IconExternalLink, IconSearch } from '@tabler/icons-react'
import Loading from '@/components/ui/loading'
import { Th } from '@/components/ui/table'
import {
    downloadFile, getCompanyList, getContactList, getInvoiceList,
    getPaymentList, getProjectList, getTankList, getChartOfAccountsList,
} from '@/lib/IO'
import {
    Building2, Calendar, Receipt, Clock, Info, ExternalLink,
    CircleUser, TextIcon, ArrowRightLeft, ArrowDownToLine,
    ArrowUpFromLine, ArrowUpToLine, Banknote, FileText, Cylinder
} from 'lucide-react'

export default function InvoiceView({invoiceId, hide}: {invoiceId: string, hide?: boolean}) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        companies: false,
        contacts: false,
        projects: false,
        tanks: false,
        payments: false,
        chart: false,
        sales: false,
        purchases: false

    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const projects = useSelector((state: RootState) => state.data.projects)
    const payments = useSelector((state: RootState) => state.data.payments)
    const tanks = useSelector((state: RootState) => state.data.tanks)
    const chart = useSelector((state: RootState) => state.data.chart)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const invoice : invoiceStruct | undefined = useMemo(() => {
        return [...sales.data, ...purchases.data].find(i => i.id === invoiceId) || undefined
    }, [sales.data, purchases.data, invoiceId])

    const [sortedPaymentPlan, setSortedPaymentPlan] = useState<paymentStruct[]>([])
    const [sortedPayments, setSortedPayments] = useState<paymentStruct[]>([])
    const [planSortBy, setPlanSortBy] = useState<'date' | 'source' | 'amount' | 'direction'>('date')
    const [planReverseSortDirection, setPlanReverseSortDirection] = useState(true)
    const [paymentsSortBy, setPaymentsSortBy] = useState<'date' | 'source' | 'amount' | 'direction'>('date')
    const [paymentsReverseSortDirection, setPaymentsReverseSortDirection] = useState(true)
    const [searchPlan, setSearchPlan] = useState('')
    const [searchPayments, setSearchPayments] = useState('')
    const [inventoryTransactions, setInventoryTransactions] = useState<any[]>([])

    const canEdit = useMemo(() => hasEditAccess(`${invoice?.type}s`), [invoice?.type])

    const activeCompany = companies.data.find(c => c.id === invoice?.company_id)
    const allocatedProjects = useMemo(() => {
        if (!invoice?.project_allocations) return []
        return Object.entries(invoice.project_allocations).map(([projectId, amount]) => {
            const project = projects.data.find(p => p.id === projectId)
            return {
                project,
                amount,
                percentage: (amount / invoice.amount) * 100
            }
        }).filter(({ project }) => project !== undefined)
    }, [invoice?.project_allocations, projects.data, invoice?.amount])

    const totalPaid = useMemo(() => payments.data
        .filter(payment => payment.invoice_id === invoice?.id)
        .reduce((acc, payment) => acc + (payment.amount || 0), 0),
        [payments.data, invoice?.id]
    )
    const remainingAmount = useMemo(() =>
        invoice?.status === invoiceStatusTypes.refund
        ? 0
        : (invoice?.amount || 0) - totalPaid,
        [invoice, totalPaid]
    )

    const filterData = useCallback((data: paymentStruct[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.source?.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        )
    }, [])

    const sortData = useCallback((
        data: paymentStruct[],
        sortBy: keyof paymentStruct | null,
        reversed: boolean,
        search: string
    ) => {
        let sortedData = [...data]
        if (sortBy) {
            sortedData.sort((a, b) => {
                if (sortBy === 'amount') {
                    return reversed ? b.amount - a.amount : a.amount - b.amount
                }
                return reversed
                    ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                    : String(a[sortBy]).localeCompare(String(b[sortBy]))
            })
        }
        return filterData(sortedData, search).slice(0, 10)
    }, [filterData])

    useEffect(() => {
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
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
    }, [contacts, companies, projects, tanks, payments, chart, fetchingRef, dispatch, sales, purchases])

    useEffect(() => {
        const loadInventoryTransactions = async () => {
            if (invoice?.is_inventory && invoice?.id) {
                const response = await fetch(`/api/inventory-transactions?invoiceId=${invoice.id}`, {
                    method: 'GET',
                    credentials: 'include',
                    headers: {'Content-Type': 'application/json'}
                })
                if (response.ok) {
                    const transactions = await response.json()
                    setInventoryTransactions(transactions)
                }
            }
        }
        loadInventoryTransactions()
    }, [invoice?.id, invoice?.is_inventory])

    useEffect(() => {
        setSortedPaymentPlan(
            sortData(
                payments.data.filter(payment => payment.invoice_id === invoice?.id && payment.is_future),
                planSortBy,
                planReverseSortDirection,
                searchPlan
            )
        )
    }, [payments, planSortBy, planReverseSortDirection, searchPlan, invoice, sortData])

    useEffect(() => {
        setSortedPayments(
            sortData(
                payments.data.filter(payment => payment.invoice_id === invoice?.id && !payment.is_future),
                paymentsSortBy,
                paymentsReverseSortDirection,
                searchPayments
            )
        )
    }, [payments, paymentsSortBy, paymentsReverseSortDirection, searchPayments, invoice, sortData])

    const handleTransaction = (type: 'payment' | 'refund') => {
        const { content, footer } = InvoiceTransactionWithFooter({
            invoice,
            type,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => closeDrawer(stack.length),
            invoiceType: invoice?.type as 'sale' | 'purchase'
        })
        pushDrawer({content, footer})
    }

    const handleOpenInvoiceFile = async () => {
        if (!invoice?.has_file) return
        try {
            const url = await downloadFile('invoice', invoice.id!)
            if (url) {
                window.open(url, '_blank')
                setTimeout(() => URL.revokeObjectURL(url), 1000)
            }
        } catch (error) {
            console.error('Error opening license file:', error)
        }
    }



    if (Object.values(fetchingRef.current).some(fetching => fetching) || !contacts.didFetch) {
        return <Loading />
    }

    if (!invoice) return null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Text size="xl" fw={700}>{invoice.type.charAt(0).toUpperCase() + invoice.type.slice(1)} Details</Text>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = InvoiceFormWithFooter({
                                        invoice,
                                        type: invoice?.type as 'sale' | 'purchase' || 'sale',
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
                        <Text size="lg" fw={600}>Summary</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color={invoice.status === invoiceStatusTypes.paid
                            ? 'green'
                            : invoice.status === invoiceStatusTypes.partially_paid
                                ? 'yellow'
                                : invoice.status === invoiceStatusTypes.refund
                                    ? 'gray'
                                    : invoice.status === invoiceStatusTypes.pending
                                        ? 'orange'
                                        : 'red'
                        }
                        radius="md"
                    >
                        {invoice.status}
                    </Badge>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <CircleUser size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Contact:</Text>
                        <Group
                            gap="xs"
                            className="hover:bg-gray-50 cursor-pointer rounded"
                            onClick={() => {
                                const contact = contacts.data.find(c => c.id === invoice.contact_id)
                                if (contact) {
                                    pushDrawer({
                                        content: <ContactView contactId={contact.id} />,
                                        exportOverview: () => generateContactPDF(contact),
                                        exportSOA: () => generateContactSOA(contact)
                                    })
                                }
                            }}
                        >
                            <Text size="sm">{contacts.data.find(c => c.id === invoice.contact_id)?.name}</Text>
                            <ExternalLink size={14} className="text-gray-400" />
                        </Group>
                    </Group>
                    {activeCompany && (
                        <Group gap="xs" align="center">
                            <Building2 size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Company:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    pushDrawer({
                                        content: <CompanyView companyId={activeCompany.id} />,
                                        exportOverview: () => generateCompanyPDF(activeCompany)
                                    })
                                }}
                            >
                                <Text size="sm">{activeCompany.name}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    )}
                    <Group gap="xs" align="center">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Invoice Number:</Text>
                        <Text size="sm">{invoice.number}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Issue Date:</Text>
                        <Text size="sm">{new Date(invoice.date).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Due Date:</Text>
                        <Text size="sm">{new Date(invoice.due).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <TextIcon size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Description:</Text>
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxWidth: '60%' }}>
                            {invoice.item}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Banknote size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={700} w={120}>Total Amount:</Text>
                        <Text size="sm" fw={600}>
                            {currencyFormatter(currencyTypes.AED).format(invoice.amount)}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Banknote size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={700} w={120}>Remaining:</Text>
                        <Text size="sm" fw={600}>
                            {currencyFormatter(currencyTypes.AED).format(remainingAmount)}
                        </Text>
                    </Group>
                </Stack>
            </Box>

            {invoice.chart_id && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Receipt size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Chart Account</Text>
                    </Group>
                    <Text size="sm">
                        {chart.data.find(c => c.id === invoice.chart_id)?.name || 'Unknown Account'}
                    </Text>
                </Box>
            )}

            {invoice.is_inventory && inventoryTransactions.length > 0 && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Cylinder size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Inventory Transactions</Text>
                    </Group>
                    <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                        <Table stickyHeader stickyHeaderOffset={0}>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>Tank Number</Table.Th>
                                    <Table.Th>Volume</Table.Th>
                                    <Table.Th>Cargo Type</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {inventoryTransactions.map((transaction) => {
                                    const tank = tanks.data.find(t => t.id === transaction.tank_id)
                                    return (
                                        <Table.Tr
                                            key={transaction.id}
                                            className="hover:bg-gray-50 cursor-pointer"
                                            onClick={() => {
                                                pushDrawer({
                                                    content: <TankView tankId={transaction.tank_id} />
                                                })
                                            }}
                                        >
                                            <Table.Td>
                                                <Group gap="xs">
                                                    <ExternalLink size={14} className="text-gray-400" />
                                                    <Text size="sm">{tank?.number || 'Unknown Tank'}</Text>
                                                </Group>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text size="sm">{transaction.volume} MT</Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text size="sm">{transaction.cargo || '-'}</Text>
                                            </Table.Td>
                                        </Table.Tr>
                                    )
                                })}
                            </Table.Tbody>
                        </Table>
                    </Box>
                </Box>
            )}

            {allocatedProjects.length > 0 && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Building2 size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Project Allocations</Text>
                    </Group>
                    <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                        <Table stickyHeader stickyHeaderOffset={0}>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>Project</Table.Th>
                                    <Table.Th>Start Date</Table.Th>
                                    <Table.Th>Allocated Amount</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {allocatedProjects.map(({ project, amount }) => (
                                    <Table.Tr
                                        key={project?.id}
                                        className="hover:bg-gray-50 cursor-pointer"
                                        onClick={() => {
                                            if (project?.id) {
                                                pushDrawer({
                                                    content: <ProjectView projectId={project.id} />,
                                                    exportOverview: () => generateProjectPDF(project)
                                                })
                                            }
                                        }}
                                    >
                                        <Table.Td>
                                            <Group gap="xs">
                                                <ExternalLink size={14} className="text-gray-400" />
                                                <Text size="sm">{project?.number} - {project?.name}</Text>
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm">
                                                {new Date(project?.start || '').toISOString().split('T')[0]}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm">{numberFormatter(amount)}</Text>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Box>
                </Box>
            )}

            {!hide && (
                <Group grow>
                    <Button
                        variant="outline"
                        color="green"
                        radius={6}
                        leftSection={
                            invoice.type === 'sale' ? <ArrowDownToLine size={16} /> : <ArrowUpToLine size={16} />
                        }
                        onClick={() => handleTransaction('payment')}
                        bg='white'
                        disabled={!canEdit}
                        size="xs"
                    >
                        <Text size="sm" fw={500}>Add / Schedule Payment</Text>
                    </Button>
                    <Button
                        variant="outline"
                        color="red"
                        radius={6}
                        leftSection={
                            invoice.type === 'sale' ? <ArrowUpFromLine size={16} /> : <ArrowDownToLine size={16} />
                        }
                        onClick={() => handleTransaction('refund')}
                        bg='white'
                        disabled={!canEdit}
                        size="xs"
                    >
                        <Text size="sm" fw={500}>Process / Schedule Refund</Text>
                    </Button>
                </Group>
            )}

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Clock size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Scheduled Payments</Text>
                </Group>


                {sortedPaymentPlan.length > 0 ? (
                    <>
                        <TextInput
                            placeholder="Search scheduled payments..."
                            leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                            value={searchPlan}
                            onChange={(e) => setSearchPlan(e.currentTarget.value)}
                            size="xs"
                            mb="sm"
                            radius="md"
                        />
                        <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                            <Table stickyHeader stickyHeaderOffset={0}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Th
                                            sorted={planSortBy === 'direction'}
                                            reversed={planReverseSortDirection}
                                            onSort={() => {
                                                setPlanSortBy('direction')
                                                setPlanReverseSortDirection(planSortBy === 'direction' ? !planReverseSortDirection : false)
                                            }}
                                        >
                                            Type
                                        </Th>
                                        <Th
                                            sorted={planSortBy === 'date'}
                                            reversed={planReverseSortDirection}
                                            onSort={() => {
                                                setPlanSortBy('date')
                                                setPlanReverseSortDirection(planSortBy === 'date' ? !planReverseSortDirection : false)
                                            }}
                                        >
                                            Date
                                        </Th>
                                        <Th
                                            sorted={planSortBy === 'source'}
                                            reversed={planReverseSortDirection}
                                            onSort={() => {
                                                setPlanSortBy('source')
                                                setPlanReverseSortDirection(planSortBy === 'source' ? !planReverseSortDirection : false)
                                            }}
                                        >
                                            Source
                                        </Th>
                                        <Th
                                            sorted={planSortBy === 'amount'}
                                            reversed={planReverseSortDirection}
                                            onSort={() => {
                                                setPlanSortBy('amount')
                                                setPlanReverseSortDirection(planSortBy === 'amount' ? !planReverseSortDirection : false)
                                            }}
                                        >
                                            Amount
                                        </Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {sortedPaymentPlan.map((payment, index) => (
                                        <Table.Tr
                                            key={index}
                                            className="hover:bg-gray-50 cursor-pointer"
                                            onClick={() => {
                                                pushDrawer({
                                                    content: <PaymentView paymentId={payment.id} />,
                                                    exportOverview: () => generatePaymentPDF(payment)
                                                })
                                            }}
                                        >
                                            <Table.Td>
                                                <Badge
                                                    variant="outline"
                                                    radius="sm"
                                                    color={
                                                        payment.direction === 'pay-in' || payment.direction === 'refund-in'
                                                            ? 'green'
                                                            : 'red'
                                                    }
                                                >
                                                    {payment.direction === 'pay-in' || payment.direction === 'refund-in' ? 'CR' : 'DB'}
                                                </Badge>
                                            </Table.Td>
                                            <Table.Td>
                                                <Group gap="xs" miw={120}>
                                                    <ExternalLink size={14} className="text-gray-400" />
                                                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                                                        {new Date(payment.date).toISOString().split('T')[0]}
                                                    </Text>
                                                </Group>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text size='sm' fw={400}>
                                                    {payment.source}
                                                </Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                                                    {`AED ${numberFormatter(Math.abs(payment.amount))}`}
                                                </Text>
                                            </Table.Td>
                                        </Table.Tr>
                                    ))}
                                </Table.Tbody>
                            </Table>
                        </Box>
                    </>
                ) : (
                    <Text size="sm" c="dimmed" ta="center">No scheduled payments</Text>
                )}
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <ArrowRightLeft size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Cleared Payments</Text>
                </Group>

                {sortedPayments.length > 0 ? (
                    <>
                        <TextInput
                            placeholder="Search transactions..."
                            leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                            value={searchPayments}
                            onChange={(e) => setSearchPayments(e.currentTarget.value)}
                            size="xs"
                            mb="sm"
                            radius="md"
                        />

                        <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                            <Table stickyHeader stickyHeaderOffset={0}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Th
                                            sorted={paymentsSortBy === 'direction'}
                                            reversed={paymentsReverseSortDirection}
                                            onSort={() => {
                                                setPaymentsSortBy('direction')
                                                setPaymentsReverseSortDirection(paymentsSortBy === 'direction' ? !paymentsReverseSortDirection : false)
                                            }}
                                        >
                                            Type
                                        </Th>
                                        <Th
                                            sorted={paymentsSortBy === 'date'}
                                            reversed={paymentsReverseSortDirection}
                                            onSort={() => {
                                                setPaymentsSortBy('date')
                                                setPaymentsReverseSortDirection(paymentsSortBy === 'date' ? !paymentsReverseSortDirection : false)
                                            }}
                                        >
                                            Date
                                        </Th>
                                        <Th
                                            sorted={paymentsSortBy === 'source'}
                                            reversed={paymentsReverseSortDirection}
                                            onSort={() => {
                                                setPaymentsSortBy('source')
                                                setPaymentsReverseSortDirection(paymentsSortBy === 'source' ? !paymentsReverseSortDirection : false)
                                            }}
                                        >
                                            Description
                                        </Th>
                                        <Th
                                            sorted={paymentsSortBy === 'amount'}
                                            reversed={paymentsReverseSortDirection}
                                            onSort={() => {
                                                setPaymentsSortBy('amount')
                                                setPaymentsReverseSortDirection(paymentsSortBy === 'amount' ? !paymentsReverseSortDirection : false)
                                            }}
                                        >
                                            Amount
                                        </Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {sortedPayments.map((payment, index) => (
                                        <Table.Tr
                                            key={index}
                                            className={`hover:bg-gray-50 ${!payment.is_assigned ? 'cursor-pointer' : ''}`}
                                            onClick={() => {
                                                if (payment.is_assigned) return
                                                pushDrawer({
                                                    content: <PaymentView paymentId={payment.id} />,
                                                    exportOverview: () => generatePaymentPDF(payment)
                                                })
                                            }}
                                        >
                                            <Table.Td>
                                                <Badge
                                                    variant="outline"
                                                    radius="sm"
                                                    color={
                                                        payment.direction === 'pay-in' || payment.direction === 'refund-in'
                                                            ? 'green'
                                                            : 'red'
                                                    }
                                                >
                                                    {payment.direction === 'pay-in' || payment.direction === 'refund-in' ? 'CR' : 'DB'}
                                                </Badge>
                                            </Table.Td>
                                            <Table.Td>
                                                <Group gap="xs" miw={120}>
                                                    <ExternalLink size={14} className="text-gray-400" />
                                                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                                                        {new Date(payment.date).toISOString().split('T')[0]}
                                                    </Text>
                                                </Group>

                                            </Table.Td>
                                            <Table.Td>
                                                <Text size='sm' fw={400}>
                                                    {payment.source}
                                                </Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                                                    {`AED ${numberFormatter(Math.abs(payment.amount))}`}
                                                </Text>
                                            </Table.Td>
                                        </Table.Tr>
                                    ))}
                                </Table.Tbody>
                            </Table>
                        </Box>
                    </>
                ) : (
                    <Text size="sm" c="dimmed" ta="center">No transactions</Text>
                )}

            </Box>

            {invoice?.has_file && (

                <Box className="bg-white rounded-lg p-4" style={{ border: '1px solid var(--mantine-color-gray-2)' }}>
                    <Group justify="space-between" mb="md">
                        <Group gap="xs">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Invoice Document</Text>
                        </Group>
                        <Button
                            variant="outline"
                            color="indigo"
                            radius="md"
                            size="xs"
                            leftSection={<IconExternalLink size="1rem" />}
                            onClick={() => {
                                handleOpenInvoiceFile()
                            }}
                        >
                            View Invoice
                        </Button>
                    </Group>
                </Box>
            )}
        </Stack>
    )
}