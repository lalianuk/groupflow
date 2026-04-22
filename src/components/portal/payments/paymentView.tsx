import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import {Box, Stack, Group, Text, Table, Button, Badge} from "@mantine/core"
import { contactStruct, invoiceStruct, paymentStruct, currencyTypes } from "@/lib/interface"
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import InvoiceView from "../invoice/invoiceView"
import { useDrawer } from "../shell/drawerStack"
import ContactView from "../contact/contactView"
import { IconSearch } from '@tabler/icons-react'
import { TextInput, rem } from '@mantine/core'
import PaymentFormWithFooter from "./paymentFrom"
import CompanyView from "../companies/companyView"
import { generateInvoicePDF } from "@/lib/pdfExport/invoicePDF"
import { generateContactPDF } from "@/lib/pdfExport/contactPDF"
import { generateContactSOA } from "@/lib/pdfExport/contactSOA"
import { generateCompanyPDF } from "@/lib/pdfExport/companyPDF"
import { hasEditAccess } from "@/lib/auth/authorization"
import { currencyFormatter } from "@/lib/utils"
import { Th } from '@/components/ui/table'
import Loading from "@/components/ui/loading"
import { getCompanyList, getContactList, getInvoiceList, getPaymentList } from "@/lib/IO"
import {
    Receipt, Building2, Calendar, DollarSign, ArrowRightLeft,
    CreditCard, ExternalLink, CircleUser
} from 'lucide-react'

const formatter = currencyFormatter(currencyTypes.AED)

export default function PaymentView({paymentId}: {paymentId: string}) {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        contacts: false,
        sales: false,
        purchases: false,
        companies: false,
        payments: false,
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const companies = useSelector((state: RootState) => state.data.companies)
    const payments = useSelector((state: RootState) => state.data.payments)

    const payment : paymentStruct | undefined = useMemo(() => {
        return payments.data.find(p => p.id === paymentId)
    }, [payments.data, paymentId])

    const canEdit = useMemo(() => hasEditAccess('payments'), [])

    const [linkedPayments, setLinkedPayments] = useState<paymentStruct[]>([])

    const [contact, setContact] = useState<contactStruct | null>(null)
    const [invoices, setInvoices] = useState<invoiceStruct[]>([])
    const [sortedInvoices, setSortedInvoices] = useState<invoiceStruct[]>([])
    const [sortBy, setSortBy] = useState<keyof invoiceStruct | null>('date')
    const [reverseSortDirection, setReverseSortDirection] = useState(true)
    const [search, setSearch] = useState('')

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
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
    }, [contacts, sales, purchases, companies, payments, fetchingRef, dispatch])

    const filterData = useCallback((data: invoiceStruct[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.number.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        )
    }, [])

    const sortData = useCallback((
        data: invoiceStruct[],
        sortBy: keyof invoiceStruct | null,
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
        return filterData(sortedData, search)
    }, [filterData])

    const getFormLabels = () => {
        switch (payment?.direction) {
            case 'pay-in': return { paidBy: 'Received By', contact: 'Paid by' }
            case 'pay-out': return { paidBy: 'Paid by', contact: 'Paid To' }
            case 'refund-in': return { paidBy: 'Refund Received By', contact: 'Refund Issued By' }
            case 'refund-out': return { paidBy: 'Refund Issued By', contact: 'Refund Issued To' }
        }
        return { paidBy: 'Error', contact: 'Error' }
    }

    useEffect(() => {

        if (!payment) return

        let linkedInvoices: invoiceStruct[] = []
        let linkedPayments: paymentStruct[] = []

        if (payment.invoice_id) {
            linkedPayments = [payment]
            linkedInvoices = [...sales.data, ...purchases.data]
                .filter(invoice => invoice.id === payment.invoice_id)
        } else {
            linkedPayments = payments.data
                .filter(p => p.payment_group_id?.includes(payment.id))!
            linkedInvoices = [...sales.data, ...purchases.data]
                .filter(invoice => linkedPayments.some(p => p.invoice_id === invoice.id))
        }

        setInvoices(linkedInvoices)
        setLinkedPayments(linkedPayments)
        setContact(contacts.data.find(c => c.id === payment.contact_id) || null)


    }, [contacts, sales, purchases, payments, payment])

    useEffect(() => {
        if (invoices.length > 0) {
            setSortedInvoices(sortData(invoices, sortBy, reverseSortDirection, search).slice(0, 10))
        }
    }, [invoices, sortBy, reverseSortDirection, search, sortData])

    if (!payment) {
        return <Loading />
    }

    //Should never happen, but just in case
    if (payment && payment.is_assigned) return

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <CreditCard size={24} className="text-muted-foreground" />
                        <Text size="xl" fw={700}>Payment Details</Text>
                    </Group>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = PaymentFormWithFooter({
                                        paymentId: payment.id, close: () => closeDrawer(stack.length)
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
                        <DollarSign size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Payment Information</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color={
                            payment?.direction === 'pay-in' || payment?.direction === 'refund-in'
                                ? 'green'
                                : 'red'
                        }
                        radius='md'

                    >
                        {payment?.direction}
                    </Badge>
                </Group>
                <Stack gap="md">
                    {contact && (
                        <Group gap="xs" align="center">
                            <CircleUser size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>{getFormLabels().contact}:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    pushDrawer({
                                        content: <ContactView contactId={contact.id} />,
                                        exportOverview: () => generateContactPDF(contact),
                                        exportSOA: () => generateContactSOA(contact)
                                    })
                                }}
                            >
                                <Text size="sm">{contact.name}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    )}
                    {payment.company_id && (
                        <Group gap="xs" align="center">
                            <Building2 size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>{getFormLabels().paidBy}:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    const company = companies.data.find(c => c.id === payment.company_id)
                                    if (company) {
                                        pushDrawer({
                                            content: <CompanyView companyId={payment.company_id} />,
                                            exportOverview: () => generateCompanyPDF(company)
                                        })
                                    }
                                }}
                            >
                                <Text size="sm">
                                    {companies.data.find(c => c.id === payment.company_id)?.name}
                                </Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    )}
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Payment Date:</Text>
                        <Text size="sm">{new Date(payment.date).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Amount:</Text>
                        <Text size="sm">{formatter.format(Math.abs(payment.amount))}</Text>
                    </Group>
                    <Group gap="xs" align="start">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Description:</Text>
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxWidth: '60%' }}>
                            {payment.source}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Type:</Text>
                        <Text size="sm">
                            {payment.on_account ? "Payment on Account" : "Invoice Payment"}
                        </Text>
                    </Group>
                </Stack>
            </Box>

            {!payment.on_account && invoices.length > 0 && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <ArrowRightLeft size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Linked Invoices</Text>
                    </Group>

                    <TextInput
                        placeholder="Search invoices..."
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        value={search}
                        onChange={(e) => setSearch(e.currentTarget.value)}
                        size="xs"
                        mb="sm"
                        radius="md"
                    />

                    <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                        <Table stickyHeader stickyHeaderOffset={0}>
                            <Table.Thead>
                                <Table.Tr>
                                    <Th
                                        sorted={sortBy === 'number'}
                                        reversed={reverseSortDirection}
                                        onSort={() => {
                                            setSortBy('number')
                                            setReverseSortDirection(!reverseSortDirection)
                                        }}
                                    >
                                        Invoice Number
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'date'}
                                        reversed={reverseSortDirection}
                                        onSort={() => {
                                            setSortBy('date')
                                            setReverseSortDirection(!reverseSortDirection)
                                        }}
                                    >
                                        Invoice Date
                                    </Th>
                                    <Th
                                        sorted={sortBy === 'amount'}
                                        reversed={reverseSortDirection}
                                        onSort={() => {
                                            setSortBy('amount')
                                            setReverseSortDirection(!reverseSortDirection)
                                        }}
                                    >
                                        Invoice Total
                                    </Th>
                                    <Table.Th style={{textAlign: 'right'}}>Amount Applied</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {sortedInvoices.map((invoice) => {
                                    const appliedAmount = linkedPayments
                                        .filter(p => p.invoice_id === invoice.id)
                                        .reduce((acc, p) => acc + p.amount, 0)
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
                                            <Table.Td align="right">{formatter.format(invoice.amount)}</Table.Td>
                                            <Table.Td align="right">{formatter.format(Math.abs(appliedAmount))}</Table.Td>
                                        </Table.Tr>
                                    )
                                })}
                            </Table.Tbody>
                        </Table>
                    </Box>
                </Box>
            )}

            {payment.on_account && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Receipt size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Payment on Account</Text>
                    </Group>
                    <Text size="sm">This payment is not linked to any specific invoice.</Text>
                </Box>
            )}
        </Stack>
    )
}
