import { useDrawer } from '../shell/drawerStack'
import InvoiceView from '../invoice/invoiceView'
import { useSelector, useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { RootState } from '@/redux/store'
import { hasEditAccess } from '@/lib/auth/authorization'
import { useEffect, useMemo, useRef, useState } from 'react'
import ContactFormWithFooter from './contactForm'
import PaymentView from '../payments/paymentView'
import { invoiceStatusTypes } from '@/lib/interface'
import { generateInvoicePDF } from '@/lib/pdfExport/invoicePDF'
import { generatePaymentPDF } from '@/lib/pdfExport/paymentPDF'
import { IconSearch } from '@tabler/icons-react'
import { currencyFormatter, numberFormatter } from '@/lib/utils'
import { contactStruct, invoiceStruct, paymentStruct, currencyTypes } from '@/lib/interface'
import { Th } from '@/components/ui/table'
import Loading from '@/components/ui/loading'
import {
    User2, Mail, Phone, FileText, Receipt, Info, DollarSign, ExternalLink, ArrowRightLeft
} from 'lucide-react'
import {
    getContactList, getInvoiceList, getCompanyList, getProjectList, getPaymentList
} from '@/lib/IO'
import {
    Stack, Text, Group, Box, Table, Button, Badge, TextInput, rem
} from '@mantine/core'

const formatter = currencyFormatter(currencyTypes.AED)

export default function ContactView({contactId}: {contactId: string}) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        contacts: false,
        companies: false,
        projects: false,
        sales: false,
        purchases: false,
        payments: false,
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const projects = useSelector((state: RootState) => state.data.projects)
    const payments = useSelector((state: RootState) => state.data.payments)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const contact : contactStruct | undefined = useMemo(() => {
        return contacts.data.find(c => c.id === contactId)
    }, [contacts.data, contactId])

    const canEdit = useMemo(() => hasEditAccess('contacts'), [])
    const handleEdit = () => {
        const { content, footer } = ContactFormWithFooter({
            contact,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const [sortedInvoices, setSortedInvoices] = useState<invoiceStruct[]>([])
    const [sortInvoicesBy, setSortInvoicesBy] = useState<keyof invoiceStruct | 'outstanding'>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(true)
    const [searchInvoices, setSearchInvoices] = useState('')

    const [sortedPayments, setSortedPayments] = useState<paymentStruct[]>([])
    const [sortPaymentsBy, setSortPaymentsBy] = useState<'date' | 'source' | 'amount' | 'direction'>('date')
    const [reverseSortPaymentsDirection, setReverseSortPaymentsDirection] = useState(true)
    const [searchPayments, setSearchPayments] = useState('')

    const [totalPaymentsOnAccount, setTotalPaymentsOnAccount] = useState(0)
    const [totalSalesInvoiced, setTotalSalesInvoiced] = useState(0)
    const [totalPurchasesInvoiced, setTotalPurchasesInvoiced] = useState(0)
    const [salesRefunds, setSalesRefunds] = useState(0)
    const [purchaseRefunds, setPurchaseRefunds] = useState(0)
    const [salesPayments, setSalesPayments] = useState(0)
    const [purchasePayments, setPurchasePayments] = useState(0)
    const [salesOutstanding, setSalesOutstanding] = useState(0)
    const [purchasesOutstanding, setPurchasesOutstanding] = useState(0)
    const [netPosition, setNetPosition] = useState(0)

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
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }

    }, [
        contacts.didFetch, companies.didFetch, projects.didFetch,
        payments.didFetch, fetchingRef, sales.didFetch,
        purchases.didFetch, dispatch
    ])

    const sortInvoices = (
        data: invoiceStruct[],
        sortBy: keyof invoiceStruct | 'outstanding',
        reversed: boolean,
        search: string
    ) => {
        let sortedData = [...data]
        sortedData.sort((a, b) => {
            if (sortBy === 'outstanding') {
                const outA = Number(a.outstanding)
                const outB = Number(b.outstanding)
                return reversed ? outB - outA : outA - outB
            }
            if (sortBy === 'amount') {
                const amtA = Number(a.amount)
                const amtB = Number(b.amount)
                return reversed ? amtB - amtA : amtA - amtB
            }
            return reversed
                ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                : String(a[sortBy]).localeCompare(String(b[sortBy]))
        })

        const query = search.toLowerCase().trim()
        return sortedData.filter((item) =>
            item.number.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        ).slice(0, 20)
    }
    const sortPaymentsData = (
        data: paymentStruct[],
        sortBy: 'date' | 'source' | 'amount' | 'direction',
        reversed: boolean,
        search: string
    ) => {
        let sortedData = [...data]

        sortedData.sort((a, b) => {
            if (sortBy === 'amount') {
                const amtA = Number(a.amount)
                const amtB = Number(b.amount)
                return reversed ? amtB - amtA : amtA - amtB
            }
            if (sortBy === 'date') {
                return reversed
                    ? new Date(b.date).getTime() - new Date(a.date).getTime()
                    : new Date(a.date).getTime() - new Date(b.date).getTime()
            }
            return reversed
                ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                : String(a[sortBy]).localeCompare(String(b[sortBy]))
        })

        const query = search.toLowerCase().trim()
        return sortedData.filter((item) =>
            item.source?.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        ).slice(0, 20)
    }

    useEffect(() => {
        if (sales.didFetch && purchases.didFetch && contact) {
            const invoices = sales.data.concat(purchases.data)
                .filter(inv => inv.contact_id === contact.id)
            setSortedInvoices(
                sortInvoices(
                    invoices, sortInvoicesBy, reverseSortDirection, searchInvoices
                )
            )
        }
    }, [sales, purchases, sortInvoicesBy, reverseSortDirection, searchInvoices, contact])

    useEffect(() => {
        if (!payments.didFetch || !contact) return
        const allPayments = payments.data.filter(p =>
            p.contact_id === contact.id && !p.is_future && !p.is_assigned && p.payment_group_id === null
        )
        setSortedPayments(
            sortPaymentsData(
                allPayments, sortPaymentsBy, reverseSortPaymentsDirection, searchPayments
            )
        )
    }, [contact?.id, sortPaymentsBy, reverseSortPaymentsDirection, searchPayments, payments, contact])

    useEffect(() => {
        if (!sales.didFetch || !purchases.didFetch || !payments.didFetch || !contact) return
        const salesInvoices = sales.data.filter(inv => inv.contact_id === contact.id)
        const purchaseInvoices = purchases.data.filter(inv => inv.contact_id === contact.id)

        const allPayments = payments.data.filter(p => p.contact_id === contact.id)
        const totalPaymentsOnAccount = allPayments
            .filter(p => p.on_account)
            .reduce((sum, p) => sum + p.amount, 0)
        const assignedPaymentsOnAccount = allPayments
            .filter(p => p.on_account && p.invoice_id)
            .map(p => Object.values(p.assignments || {}).reduce((a, b) => a + b, 0))
            .reduce((sum, amount) => sum + amount, 0)
        const unappliedPaymentsOnAccount = Math.max(
            totalPaymentsOnAccount - assignedPaymentsOnAccount,
            0
        )

        const totalSalesInvoiced = salesInvoices
            .reduce((sum, inv) => sum + inv.amount, 0)
        const totalPurchasesInvoiced = purchaseInvoices
            .reduce((sum, inv) => sum + inv.amount, 0)

        const salesRefunds = salesInvoices
            .filter(inv => inv.status === invoiceStatusTypes.refund)
            .reduce((sum, inv) => sum + inv.amount, 0)
        const purchaseRefunds = purchaseInvoices
            .filter(inv => inv.status === invoiceStatusTypes.refund)
            .reduce((sum, inv) => sum + inv.amount, 0)

        const nonRefundedSales = salesInvoices
            .filter(inv => inv.status !== invoiceStatusTypes.refund)
            .map(inv => inv.id)
        const nonRefundedPurchases = purchaseInvoices
            .filter(inv => inv.status !== invoiceStatusTypes.refund)
            .map(inv => inv.id)

        const salesPayments = allPayments
            .filter(p => p.invoice_id && nonRefundedSales.includes(p.invoice_id))
            .reduce((sum, p) => sum + p.amount, 0)
        const purchasePayments = allPayments
            .filter(p => p.invoice_id && nonRefundedPurchases.includes(p.invoice_id))
            .reduce((sum, p) => sum + p.amount, 0)

        const salesOutstanding = totalSalesInvoiced - salesPayments - salesRefunds
        const purchasesOutstanding = totalPurchasesInvoiced - purchasePayments - purchaseRefunds
        const netPosition = salesOutstanding -
            purchasesOutstanding - unappliedPaymentsOnAccount

        setTotalPaymentsOnAccount(totalPaymentsOnAccount)
        setTotalSalesInvoiced(totalSalesInvoiced)
        setTotalPurchasesInvoiced(totalPurchasesInvoiced)
        setSalesRefunds(salesRefunds)
        setPurchaseRefunds(purchaseRefunds)
        setSalesPayments(salesPayments)
        setPurchasePayments(purchasePayments)
        setSalesOutstanding(salesOutstanding)
        setPurchasesOutstanding(purchasesOutstanding)
        setNetPosition(netPosition)

    }, [contact?.id, sales, purchases, payments, contact])

    if (!contacts.didFetch || Object.values(fetchingRef.current).some(v => v)) {
        return <Loading />
    }

    if (!contact) return null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Text size="xl" fw={700}>{contact.name}</Text>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={handleEdit}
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
                        <Text size="lg" fw={600}>Contact Information</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color={contact.type === 'customer' ? 'blue' : 'orange'}
                        radius="md"
                    >
                        {contact.type}
                    </Badge>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <User2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={60}>Name:</Text>
                        <Text size="sm">{contact.contact_name}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Mail size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={60}>Email:</Text>
                        <Text size="sm">{contact.contact_email}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Phone size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={60}>Phone:</Text>
                        <Text size="sm">{contact.contact_number}</Text>
                    </Group>
                    {contact.notes && (
                        <Group gap="xs" align="flex-start">
                            <FileText size={16} className="text-muted-foreground mt-1" />
                            <Text size="sm" fw={500} w={60}>Notes:</Text>
                            <Text size="sm" style={{ flex: 1 }}>{contact.notes}</Text>
                        </Group>
                    )}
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
                        {contact.type === 'both' ? (
                            <>
                                <Table.Tr>
                                    <Table.Td colSpan={2}>
                                        <Text size="sm" fw={600}>Sales</Text>
                                    </Table.Td>
                                </Table.Tr>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Invoiced</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm">{formatter.format(totalSalesInvoiced)}</Text></Table.Td>
                                </Table.Tr>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Paid</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm">{formatter.format(salesPayments)}</Text></Table.Td>
                                </Table.Tr>
                                {salesRefunds > 0 && (
                                    <Table.Tr>
                                        <Table.Td><Text size="sm">Refunded</Text></Table.Td>
                                        <Table.Td align="right"><Text size="sm">{formatter.format(salesRefunds)}</Text></Table.Td>
                                    </Table.Tr>
                                )}
                                <Table.Tr>
                                    <Table.Td><Text size="sm" fw={500}>Outstanding</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm" fw={500}>{formatter.format(salesOutstanding)}</Text></Table.Td>
                                </Table.Tr>

                                <Table.Tr>
                                    <Table.Td colSpan={2} pt="md">
                                        <Text size="sm" fw={600}>Purchases</Text>
                                    </Table.Td>
                                </Table.Tr>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Invoiced</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm">{formatter.format(totalPurchasesInvoiced)}</Text></Table.Td>
                                </Table.Tr>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Paid</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm">{formatter.format(purchasePayments)}</Text></Table.Td>
                                </Table.Tr>
                                {purchaseRefunds > 0 && (
                                    <Table.Tr>
                                        <Table.Td><Text size="sm">Refunded</Text></Table.Td>
                                        <Table.Td align="right"><Text size="sm">{formatter.format(purchaseRefunds)}</Text></Table.Td>
                                    </Table.Tr>
                                )}
                                <Table.Tr>
                                    <Table.Td><Text size="sm" fw={500}>Outstanding</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm" fw={500}>{formatter.format(purchasesOutstanding)}</Text></Table.Td>
                                </Table.Tr>
                            </>
                        ) : (
                            <>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Invoiced</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm">{formatter.format(contact.invoiced)}</Text></Table.Td>
                                </Table.Tr>
                                <Table.Tr>
                                    <Table.Td><Text size="sm">Total Paid</Text></Table.Td>
                                    <Table.Td align="right">
                                        <Text size="sm">
                                            {formatter.format(contact.total_payments)}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                                {(purchaseRefunds + salesRefunds) > 0 && (
                                    <Table.Tr>
                                        <Table.Td><Text size="sm">Refunded</Text></Table.Td>
                                        <Table.Td align="right">
                                            <Text size="sm">
                                                {formatter.format(purchaseRefunds + salesRefunds)}
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                )}
                                <Table.Tr>
                                    <Table.Td><Text size="sm" fw={500}>Outstanding</Text></Table.Td>
                                    <Table.Td align="right"><Text size="sm" fw={500}>{formatter.format(contact.outstanding)}</Text></Table.Td>
                                </Table.Tr>
                            </>
                        )}

                        <Table.Tr>
                            <Table.Td><Text size="sm">Planned Payments</Text></Table.Td>
                            <Table.Td align="right"><Text size="sm">{formatter.format(contact.total_planned)}</Text></Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td><Text size="sm">Payments on Account</Text></Table.Td>
                            <Table.Td align="right"><Text size="sm">{formatter.format(totalPaymentsOnAccount)}</Text></Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Td><Text size="sm" fw={600}>Net Position</Text></Table.Td>
                            <Table.Td align="right">
                                <Text
                                    size="sm"
                                    fw={600}
                                    className={netPosition < 0 ? 'text-red-600' : ''}
                                >
                                    {formatter.format(netPosition)}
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
                    <Receipt size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Invoice History</Text>
                </Group>

                {sortedInvoices.length > 0 ? (
                    <>
                        <TextInput
                            placeholder="Search invoices..."
                            leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                            value={searchInvoices}
                            onChange={(e) => setSearchInvoices(e.currentTarget.value)}
                            size="xs"
                            radius="md"
                            mb="sm"
                        />

                        <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                            <Table stickyHeader stickyHeaderOffset={0}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Th
                                            sorted={sortInvoicesBy === 'number'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortInvoicesBy('number')
                                                setReverseSortDirection(sortInvoicesBy === 'number' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Invoice Number
                                        </Th>
                                        <Th
                                            sorted={sortInvoicesBy === 'date'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortInvoicesBy('date')
                                                setReverseSortDirection(sortInvoicesBy === 'date' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Date
                                        </Th>
                                        <Th
                                            sorted={sortInvoicesBy === 'amount'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortInvoicesBy('amount')
                                                setReverseSortDirection(sortInvoicesBy === 'amount' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Amount
                                        </Th>
                                        <Th
                                            sorted={sortInvoicesBy === 'outstanding'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortInvoicesBy('outstanding')
                                                setReverseSortDirection(sortInvoicesBy === 'outstanding' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Outstanding
                                        </Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {sortedInvoices.map((invoice) => {
                                        const relevantPayments = payments.data
                                            .filter(p => p.invoice_id === invoice.id && !p.is_future)
                                        const totalPaid = relevantPayments
                                            .reduce((sum, p) => sum + p.amount, 0)
                                        const outstanding = invoice.status === invoiceStatusTypes.refund
                                            ? 0
                                            : invoice.amount - totalPaid

                                        return (
                                            <Table.Tr
                                                key={invoice.id}
                                                onClick={() => {
                                                    pushDrawer({
                                                        content: <InvoiceView invoiceId={invoice.id} hide />,
                                                        exportOverview: () => generateInvoicePDF(invoice)
                                                    })
                                                }}
                                                style={{
                                                    cursor: 'pointer',
                                                    transition: 'background-color 0.2s ease'
                                                }}
                                                className="hover:bg-gray-50"
                                            >
                                                <Table.Td>
                                                    <Group gap="xs">
                                                        <ExternalLink size={14} className="text-gray-400" />
                                                        {invoice.number}
                                                    </Group>
                                                </Table.Td>
                                                <Table.Td>{new Date(invoice.date).toISOString().split('T')[0]}</Table.Td>
                                                <Table.Td align="right">
                                                    {formatter.format(invoice.amount)}
                                                </Table.Td>
                                                <Table.Td align="right">
                                                    {formatter.format(outstanding)}
                                                </Table.Td>
                                            </Table.Tr>
                                        )
                                    })}
                                </Table.Tbody>
                            </Table>
                        </Box>
                    </>
                ) : (
                    <Text size="sm" c="dimmed" ta="center">No invoices</Text>
                )}
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <ArrowRightLeft size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Payments History</Text>
                </Group>

                {sortedPayments.length > 0 ? (
                    <>
                        <TextInput
                            placeholder="Search payments..."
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
                                            sorted={sortPaymentsBy === 'direction'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortPaymentsBy('direction')
                                                setReverseSortDirection(sortPaymentsBy === 'direction' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Type
                                        </Th>
                                        <Th
                                            sorted={sortPaymentsBy === 'date'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortPaymentsBy('date')
                                                setReverseSortDirection(sortPaymentsBy === 'date' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Date
                                        </Th>
                                        <Th
                                            sorted={sortPaymentsBy === 'source'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortPaymentsBy('source')
                                                setReverseSortDirection(sortPaymentsBy === 'source' ? !reverseSortDirection : false)
                                            }}
                                        >
                                            Description
                                        </Th>
                                        <Th
                                            sorted={sortPaymentsBy === 'amount'}
                                            reversed={reverseSortDirection}
                                            onSort={() => {
                                                setSortPaymentsBy('amount')
                                                setReverseSortDirection(sortPaymentsBy === 'amount' ? !reverseSortDirection : false)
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
                    <Text size="sm" c="dimmed" ta="center">No payments</Text>
                )}
            </Box>
        </Stack>
    )
}
