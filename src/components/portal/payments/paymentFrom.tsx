import { useForm } from "@mantine/form"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { useDispatch, useSelector } from "react-redux"
import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { Receipt, Calendar, Save, ExternalLink } from 'lucide-react'
import { useDrawer } from "@/components/portal/shell/drawerStack"
import InvoiceView from "../invoice/invoiceView"
import { DateInput } from "@mantine/dates"
import { Payment } from "@prisma/client"
import { invoiceStruct, currencyTypes } from "@/lib/interface"
import { currencyFormatter } from "@/lib/utils"
import { IconAlertCircle, IconSearch } from '@tabler/icons-react'
import { Th } from '@/components/ui/table'
import Loading from "@/components/ui/loading"
import {
    Box, Button, Group, NumberInput, Stack, rem, Textarea,
    SegmentedControl, TextInput, Select, Table, Text, Alert
} from "@mantine/core"
import {
    getCompanyList, getContactList, getInvoiceList,
    getPaymentList, insertPayment, updatePayment
} from "@/lib/IO"

interface Props {
    paymentId?: string
    close: () => void
}

function PaymentForm({ paymentId, close }: Props) {

    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const fetchingRef = useRef({
        contacts: false,
        sales: false,
        purchases: false,
        companies: false,
        payments: false,
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const payments = useSelector((state: RootState) => state.data.payments)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const [invoicePayments, setInvoicePayments] = useState<{ [invoice_id: string]: number }>({})
    const [isPaymentOnAccount, setIsPaymentOnAccount] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)
    const [isRefund, setIsRefund] = useState(false)
    const [initiallyVisibleInvoices, setInitiallyVisibleInvoices] = useState<Set<string>>(new Set())

    const [sortBy, setSortBy] = useState<keyof invoiceStruct | null>('number')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)
    const [search, setSearch] = useState('')

    const payment = useMemo(() => {
        if (!paymentId) return null
        return payments.data.find(p => p.id === paymentId)
    }, [paymentId, payments.data])

    const form = useForm<Payment>({
        initialValues: {
            id: payment?.id || '',
            date: payment?.date? new Date(payment.date) : new Date(),
            amount: payment?.amount ? Math.abs(payment.amount) : 0,
            source: payment?.source || "",
            is_future: payment?.is_future || false,
            invoice_id: payment?.invoice_id || null,
            company_id: payment?.company_id || "",
            direction: payment?.direction || 'pay-in',
            on_account: payment?.on_account || false,
            contact_id: payment?.contact_id || "",
            payment_group_id: null,
            assignments: payment?.assignments || null,
            is_assigned: false
        },
        validate: {
            date: (value) => (value ? null : "Date is required"),
            amount: (value) => (value > 0 ? null : "Amount must be greater than 0"),
            source: (value) => (value ? null : "Description is required"),
            company_id: (value) => (value ? null : "Company is required"),
        },
    })

    useEffect(() => {
        setIsRefund(form.values.direction === 'refund-in' || form.values.direction === 'refund-out')
        setFormError(null)
    }, [form.values.direction])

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
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((date) => {
                dispatch(dataStore.setPayments(date))
                fetchingRef.current.payments = false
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
    },  [
        contacts, companies, payments, sales, purchases, fetchingRef, dispatch
    ])

    useEffect(() => {
        if (!payment) return
        const initialPayments: { [invoice_id: string]: number } = {}
        if (payment.invoice_id === null) {
            const relevantPayments = payments.data.filter(p => p.payment_group_id === payment.id)
            relevantPayments.forEach(p => {
                if (!p.invoice_id) return
                initialPayments[p.invoice_id] = Math.abs(p.amount)
            })
        } else {
            initialPayments[payment.invoice_id] = Math.abs(payment.amount)
        }
        setInvoicePayments(initialPayments)
        setIsPaymentOnAccount(payment.on_account)
    }, [payment, payments.data])

    const getAdjustedOutstanding = useCallback((invoice: invoiceStruct) => {
        const paymentForInvoice = invoicePayments[invoice.id] || 0
        const res = invoice.outstanding -  paymentForInvoice
        return Math.round(res * 100) / 100
    }, [invoicePayments])

    const contactInvoices = useMemo(() => {
        const invoices = [...sales.data, ...purchases.data]
        return invoices.filter((invoice) => invoice.contact_id === form.values.contact_id)
    }, [sales.data, purchases.data, form.values.contact_id])

    useEffect(() => {
        if (form.values.contact_id) {
            const visibleInvoiceIds = new Set(
                contactInvoices
                    .filter(invoice => invoice.outstanding > 0)
                    .map(invoice => invoice.id)
            )
            setInitiallyVisibleInvoices(visibleInvoiceIds)
        }
    }, [form.values.contact_id, contactInvoices])

    const outstandingInvoices = useMemo(() => {
        const filteredInvoices = contactInvoices.filter(invoice => {
            return initiallyVisibleInvoices.has(invoice.id) || getAdjustedOutstanding(invoice) > 0
        })

        if (sortBy) {
            filteredInvoices.sort((a, b) => {
                if (sortBy === 'amount') {
                    return reverseSortDirection ? b.amount - a.amount : a.amount - b.amount
                }
                return reverseSortDirection
                    ? String(b[sortBy]).localeCompare(String(a[sortBy]))
                    : String(a[sortBy]).localeCompare(String(b[sortBy]))
            })
        }
        const query = search.toLowerCase().trim()
        return filteredInvoices.filter((item) => {
            return item.number.toLowerCase().includes(query) ||
                new Date(item.date).toISOString().includes(query) ||
                item.amount.toString().includes(query)
        })
    }, [contactInvoices, sortBy, reverseSortDirection, search, getAdjustedOutstanding, initiallyVisibleInvoices])

    const handleSubmit = async (values: Payment) => {
        setFormError(null)
        dispatch(dataStore.paymentsLoading())
        const totalAssigned = Object.values(invoicePayments).reduce((sum, amount) => sum + amount, 0)

        if (!isPaymentOnAccount && Math.abs(totalAssigned - values.amount) > 1) {
            setFormError("Total assigned amount must match the total payment amount")
            dispatch(dataStore.paymentsLoaded())
            return
        }

        let _invoicePayments
        if (isPaymentOnAccount) {
            setInvoicePayments({})
            _invoicePayments = {}
            values.invoice_id = null
        } else {
            _invoicePayments = invoicePayments
        }

        const finalize = () => {
            dispatch(dataStore.refreshData())
            close()
            form.reset()
            dispatch(dataStore.paymentsLoaded())
        }

        if (payment) {
            updatePayment(form.values, _invoicePayments).then(() => finalize())
        } else {
            insertPayment(form.values, _invoicePayments).then(() => {finalize()})
        }
    }

    const handlePaymentAllocation = (invoiceId: string, amount: number | string) => {
        const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount
        if (!isNaN(numericAmount)) {
            setInvoicePayments(prev => ({
                ...prev,
                [invoiceId]: numericAmount
            }))
        }
    }

    const getFormLabels = () => {
        switch (form.values.direction) {
            case 'pay-in': return { paidBy: 'Received By', contact: 'Paid by' }
            case 'pay-out': return { paidBy: 'Paid by', contact: 'Paid To' }
            case 'refund-in': return { paidBy: 'Refund Received By', contact: 'Refund Issued By' }
            case 'refund-out': return { paidBy: 'Refund Issued By', contact: 'Refund Issued To' }
        }
        return { paidBy: 'Error', contact: 'Error' }
    }

    if (Object.values(fetchingRef.current).some(fetching => fetching)) {
        return <Loading />
    }

    //Should never happen, but just in case
    if (payment && payment.is_assigned) return

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Receipt size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {payment ? "Edit Payment" : "New Payment"}
                    </Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >

                <SegmentedControl
                    value={form.values.direction}
                    onChange={(value) => {
                        if (value) {
                            setIsRefund(value === 'refund-in' || value === 'refund-out')
                            form.setFieldValue('direction', value)
                        }
                    }}
                    fullWidth
                    radius="md"
                    data={[
                        { label: 'Payment Received', value: 'pay-in' },
                        { label: 'Payment Made', value: 'pay-out' },
                        { label: 'Refund Made', value: 'refund-out' },
                        { label: 'Refund Received', value: 'refund-in' }
                    ]}
                    className="mb-2"
                />

                <SegmentedControl
                    value={isPaymentOnAccount ? "on_account" : "invoice"}
                    onChange={(value) => {
                        setIsPaymentOnAccount(value === "on_account")
                        form.setFieldValue('on_account', value === "on_account")
                    }}
                    fullWidth
                    radius="md"
                    data={[
                        { label: 'Apply to Invoices', value: 'invoice' },
                        { label: 'Payment on Account', value: 'on_account' }
                    ]}
                />

            </Box>

            <form id="payment-form" onSubmit={form.onSubmit(handleSubmit)}>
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
                                label="Payment Date"
                                placeholder="Select date"
                                radius="md"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                {...form.getInputProps("date")}
                            />

                            <NumberInput
                                label="Amount"
                                placeholder="Enter amount"
                                radius="md"
                                prefix="AED "
                                thousandSeparator=","
                                decimalScale={2}
                                {...form.getInputProps("amount")}
                            />

                            <Select
                                label={getFormLabels().contact}
                                placeholder="Select a contact"
                                data={contacts.data.map((contact) => ({
                                    value: contact.id,
                                    label: contact.name,
                                }))}
                                searchable
                                radius="md"
                                {...form.getInputProps("contact_id")}
                            />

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

                            <Textarea
                                label="Description"
                                placeholder="Enter payment description"
                                radius="md"
                                {...form.getInputProps("source")}
                            />

                        </Stack>
                    </Box>


                    {formError && (
                        <Alert icon={<IconAlertCircle size="1rem" />} title="Error" color="red">
                            {formError}
                        </Alert>
                    )}

                    {form.values.contact_id && !isPaymentOnAccount && (
                        <Box
                            className="bg-white rounded-lg p-4"
                            style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                        >
                            <Group gap="xs" mb="md">
                                <Receipt size={18} className="text-muted-foreground" />
                                <Text size="lg" fw={600}>
                                    {isRefund ? "Refundable Invoices" : "Outstanding Invoices"}
                                </Text>
                            </Group>

                            {outstandingInvoices.length > 0 ? (
                                <>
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
                                        <Table stickyHeader stickyHeaderOffset={0} highlightOnHover>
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
                                                        sorted={sortBy === 'amount'}
                                                        reversed={reverseSortDirection}
                                                        onSort={() => {
                                                            setSortBy('amount')
                                                            setReverseSortDirection(!reverseSortDirection)
                                                        }}
                                                    >
                                                        Total
                                                    </Th>
                                                    <Table.Th>
                                                        <Text size="sm" fw={500}>Outstanding</Text>
                                                    </Table.Th>
                                                    <Table.Th>
                                                        <Text size="sm" fw={500}>{isRefund ? "Amount to Refund" : "Amount to Pay"}</Text>
                                                    </Table.Th>
                                                </Table.Tr>
                                            </Table.Thead>
                                            <Table.Tbody>
                                                {outstandingInvoices.map((invoice) => {
                                                    const adjustedOutstanding = getAdjustedOutstanding(invoice)
                                                    const isOverpaid =  adjustedOutstanding < 0 && !isRefund
                                                    return (
                                                        <Table.Tr
                                                            key={invoice.id}
                                                            style={{ cursor: 'pointer' }}
                                                            onClick={() => pushDrawer({
                                                                content: <InvoiceView invoiceId={invoice.id} hide />
                                                            })
                                                        }>
                                                            <Table.Td>
                                                                <Group gap="xs">
                                                                    <ExternalLink size={14} className="text-gray-400" />
                                                                    {invoice.number}
                                                                </Group>
                                                            </Table.Td>
                                                            <Table.Td>{currencyFormatter(currencyTypes.AED).format(invoice.amount)}</Table.Td>
                                                            <Table.Td>{currencyFormatter(currencyTypes.AED).format(adjustedOutstanding)}</Table.Td>
                                                            <Table.Td onClick={(e) => e.stopPropagation()}>
                                                                <Stack gap={4}>
                                                                    <NumberInput
                                                                        placeholder="Amount"
                                                                        min={0}
                                                                        size="xs"
                                                                        radius="md"
                                                                        value={invoicePayments[invoice.id] || 0}
                                                                        onChange={(value) => handlePaymentAllocation(invoice.id, value || 0)}
                                                                    />
                                                                    {isOverpaid && (
                                                                        <Text size="xs" c="orange">
                                                                            Warning: This will result in an overpayment
                                                                        </Text>
                                                                    )}
                                                                </Stack>
                                                            </Table.Td>
                                                        </Table.Tr>
                                                    )
                                                })}
                                            </Table.Tbody>
                                            <Table.Tfoot>
                                                <Table.Tr style={{ backgroundColor: 'var(--mantine-color-gray-0)' }}>
                                                    <Table.Td colSpan={4}>
                                                        <Group justify="space-between">
                                                            <Text size="sm" fw={600}>
                                                                Total Assigned
                                                            </Text>
                                                            <Stack gap={2}>
                                                                <Text size="sm" fw={600}>
                                                                    {currencyFormatter(currencyTypes.AED).format(
                                                                        Object.values(invoicePayments).reduce((sum, amount) => sum + amount, 0)
                                                                    )}
                                                                </Text>
                                                                <Text size="xs" c="dimmed">
                                                                    Remaining: {currencyFormatter(currencyTypes.AED).format(
                                                                        form.values.amount - Object.values(invoicePayments).reduce((sum, amount) => sum + amount, 0)
                                                                    )}
                                                                </Text>
                                                            </Stack>
                                                        </Group>
                                                    </Table.Td>
                                                </Table.Tr>
                                            </Table.Tfoot>
                                        </Table>
                                    </Box>
                                </>
                            ) : (
                                <Text size="sm" className="text-gray-400">
                                    No outstanding invoices
                                </Text>
                            )}

                        </Box>
                    )}
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ paymentId }: Props) {

    const loading = useSelector((state: RootState) => state.data.payments.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="payment-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {paymentId ? "Update Payment" : "Create Payment"}
            </Button>
        </Group>
    )
}

export default function PaymentFormWithFooter({ paymentId, close }: Props) {

    return {
        content: <PaymentForm
            paymentId={paymentId}
            close={close}
        />,
        footer: <SubmitButton paymentId={paymentId} close={close} />
    }
}