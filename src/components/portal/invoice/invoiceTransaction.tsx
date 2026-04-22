import { invoiceStruct, currencyTypes } from "@/lib/interface"
import { DateInput } from "@mantine/dates"
import { useForm } from "@mantine/form"
import { useEffect, useMemo, useRef } from "react"
import { useSelector, useDispatch } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { generateContactPDF } from "@/lib/pdfExport/contactPDF"
import { generateContactSOA } from "@/lib/pdfExport/contactSOA"
import ContactView from "../contact/contactView"
import { useDrawer } from "../shell/drawerStack"
import { currencyFormatter } from "@/lib/utils"
import { Payment } from "@prisma/client"
import Loading from "@/components/ui/loading"
import {
    getCompanyList, getContactList, getInvoiceList, getPaymentList, insertPayment
} from "@/lib/IO"
import {
    Box, Button, Group, NumberInput, Stack, Text, TextInput, Select
} from "@mantine/core"
import {
    Receipt, Calendar, DollarSign, Wallet, ArrowDownToLine, ArrowUpFromLine,
    ArrowDownFromLine, ArrowUpToLine, Building2, ExternalLink
} from 'lucide-react'

interface Props {
    invoiceId?: string
    invoice?: invoiceStruct
    refresh: () => void
    type: 'payment' | 'refund'
    invoiceType: 'sale' | 'purchase'
    close: () => void
}

function InvoiceTransaction({ invoiceId, invoice: initialInvoice, refresh, type, close, invoiceType }: Props) {

    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const fetchingRef = useRef({
        sales: false,
        purchases: false,
        companies: false,
        contacts: false,
        payments: false,
    })

    const companies = useSelector((state: RootState) => state.data.companies)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const payments = useSelector((state: RootState) => state.data.payments)

    useEffect(() => {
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
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!payments.didFetch) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
    }, [
        companies.didFetch, contacts.didFetch, fetchingRef, sales.didFetch,
        purchases.didFetch, payments.didFetch, dispatch
    ])

    const invoice = useMemo(() => {
        if (invoiceId) {
            const invoices = [...sales.data, ...purchases.data]
            return invoices.find(i => i.id === invoiceId) || initialInvoice
        }
        return initialInvoice
    }, [invoiceId, initialInvoice, sales, purchases])
    const relevantPayments = useMemo(() => {
        if (!invoice) return []
        return payments.data.filter(payment => payment.invoice_id === invoice.id)
    }, [invoice, payments.data])

    const form = useForm<Payment>({
        initialValues: {
            id: '',
            date: new Date(),
            amount: 0,
            source: '',
            is_future: false,
            invoice_id: '',
            company_id: '',
            direction: `${type === 'payment' ? 'pay' : 'refund'}-${invoiceType === 'sale' ? 'in' : 'out'}`,
            on_account: false,
            contact_id: '',
            payment_group_id: null,
            assignments: null,
            is_assigned: false,
        },
        validate: {
            date: (value) => (value ? null : `${type === 'payment' ? 'Payment' : 'Refund'} date is required`),
            amount: (value) => {
                if (!invoice) return 'Invalid invoice'
                if (value <= 0) return 'Amount must be greater than 0'
                if (type === 'refund') {
                    const totalPaid = relevantPayments
                        .filter(payment => !payment.is_future)
                        .reduce((sum, payment) => sum + Math.abs(payment.amount), 0)
                    if (value > totalPaid) return 'Refund amount cannot exceed total paid amount'
                }
                return null
            },
            source: (value) => (value ? null : 'Source is required'),
            company_id: (value) => (value ? null : 'Company is required'),
        },
    })

    const isFuturePayment = useMemo(() => {
        const selectedDate = form.values.date
        return selectedDate > new Date()
    }, [form.values.date])

    const isOverpayment = useMemo(() => {
        if (!invoice || type === 'refund' || !payments.didFetch) return false
        const totalPaid = relevantPayments
            .filter(payment => !payment.is_future)
            .reduce((sum, payment) => sum + payment.amount, 0)
        return totalPaid + form.values.amount > invoice.amount
    }, [invoice, form.values.amount, type, relevantPayments, payments.didFetch])

    const handleSubmit = (values: Payment) => {

        if (!invoice) return
        values.invoice_id = invoice.id
        values.is_future = isFuturePayment
        values.contact_id = invoice.contact_id

        insertPayment(values, {[invoice.id]: form.values.amount}).then(() => {
            refresh()
            close()
            form.reset()
            dispatch(dataStore.paymentsLoaded())
        })
    }

    const getFormLabels = () => {
        if (type === 'payment') {
            return invoiceType === 'sale'
                ? { paidBy: 'Received By', contact: 'Paid By' }
                : { paidBy: 'Paid By', contact: 'Paid To' }
        } else {
            return invoiceType === 'sale'
                ? { paidBy: 'Refund Issued By', contact: 'Refund Issued To' }
                : { paidBy: 'Refund Received By', contact: 'Refund Issued By' }
        }
    }

    if (Object.values(fetchingRef.current).some(fetching => fetching) || !invoice) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    {type === 'payment' ?
                        invoice.type === 'sale'
                            ? <ArrowDownToLine size={24} className="text-muted-foreground" />
                            : <ArrowUpToLine size={24} className="text-muted-foreground" />
                        :
                        invoice.type === 'sale'
                            ? <ArrowUpFromLine size={24} className="text-muted-foreground" />
                            : <ArrowDownFromLine size={24} className="text-muted-foreground" />
                    }
                    <Text size="xl" fw={700}>
                        {type === 'payment' ?
                            (isFuturePayment ? "Schedule Payment" : "New Payment") :
                            "Process Refund"}
                    </Text>
                </Group>
            </Box>

            <form id="transaction-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Calendar size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Payment Details</Text>
                        </Group>

                        <Stack gap="md">
                            <DateInput
                                label={`${type === 'payment' ? 'Payment' : 'Refund'} Date`}
                                placeholder="Select date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('date')}
                            />

                            <NumberInput
                                label="Amount"
                                placeholder="Enter amount"
                                prefix="AED "
                                thousandSeparator=","
                                radius="md"
                                {...form.getInputProps('amount')}
                            />
                            {isOverpayment && (
                                <Text size="sm" c="orange">
                                    Warning: This payment will exceed the invoice amount and result in an overpayment
                                </Text>
                            )}

                            <Select
                                label={getFormLabels().paidBy}
                                placeholder="Select a company"
                                data={companies.data.map((company) => ({
                                    value: company.id!,
                                    label: company.name,
                                }))}
                                searchable
                                radius="md"
                                {...form.getInputProps("company_id")}
                            />

                            <TextInput
                                label="Description"
                                placeholder="Enter payment description"
                                radius="md"
                                {...form.getInputProps('source')}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Receipt size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Invoice Summary</Text>
                        </Group>

                        <Stack gap="md">
                            <Group gap="xs" align="center">
                                <Receipt size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Invoice Number:</Text>
                                <Text size="sm">#{invoice.number}</Text>
                            </Group>

                            <Group gap="xs" align="center">
                                <Calendar size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Invoice Date:</Text>
                                <Text size="sm">{new Date(invoice.date).toISOString().split('T')[0]}</Text>
                            </Group>

                            <Group gap="xs" align="center">
                                <Building2 size={16} className="text-muted-foreground" />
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

                            <Group gap="xs" align="center">
                                <DollarSign size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Total Amount:</Text>
                                <Text size="sm">
                                    {currencyFormatter(currencyTypes.AED).format(invoice.amount)}
                                </Text>
                            </Group>

                            <Group gap="xs" align="center">
                                <Wallet size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Amount Paid:</Text>
                                <Text size="sm">
                                    {currencyFormatter(currencyTypes.AED).format(
                                        payments.data
                                            .filter(payment => !payment.is_future)
                                            .reduce((sum, payment) => sum + payment.amount, 0)
                                    )}
                                </Text>
                            </Group>

                            <Group gap="xs" align="center">
                                <DollarSign size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>
                                    {type === 'payment' ? 'Remaining Balance:' : 'Current Balance:'}
                                </Text>
                                <Text size="sm">{currencyFormatter(currencyTypes.AED).format(invoice.outstanding)}</Text>
                            </Group>

                            <Group gap="xs" align="center">
                                <Receipt size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Status:</Text>
                                <Text size="sm" c={invoice.outstanding === 0 ? "green" : invoice.outstanding === invoice.amount ? "red" : "orange"}>
                                    {invoice.status}
                                </Text>
                            </Group>
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ type, invoiceType }: { type: 'payment' | 'refund', invoiceType: 'sale' | 'purchase' }) {

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const loading = invoiceType === 'sale' ? sales.loading : purchases.loading

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="transaction-form"
                radius="md"
                leftSection={type === 'payment' ?
                    (invoiceType === 'sale' ? <ArrowDownToLine size={16} /> : <ArrowUpToLine size={16} />) :
                    (invoiceType === 'sale' ? <ArrowUpFromLine size={16} /> : <ArrowDownFromLine size={16} />)
                }
                variant="outline"
                color={type === 'payment' ? "green" : "red"}
                loading={loading}
                disabled={loading}
            >
                {type === 'payment' ? 'Add Payment' : 'Process Refund'}
            </Button>
        </Group>
    )
}

export default function InvoiceTransactionWithFooter({ invoiceId, invoiceType, refresh, type, close }: Props) {
    return {
        content: <InvoiceTransaction
            invoiceId={invoiceId}
            refresh={refresh}
            type={type}
            close={close}
            invoiceType={invoiceType}
        />,
        footer: <SubmitButton type={type} invoiceType={invoiceType} />
    }
}