import { useState, useEffect, useMemo, useRef } from "react"
import { useForm } from "@mantine/form"
import { DateInput } from "@mantine/dates"
import { useDrawer } from "../shell/drawerStack"
import InvoiceView from "../invoice/invoiceView"
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { IconSearch } from '@tabler/icons-react'
import { TextInput, rem } from '@mantine/core'
import { Payment } from "@prisma/client"
import { currencyFormatter } from "@/lib/utils"
import { Th } from '@/components/ui/table'
import { contactStruct, currencyTypes, invoiceStruct } from "@/lib/interface"
import { AlertCircle, Receipt, Calendar, User2, Save, ExternalLink } from 'lucide-react'
import Loading from "@/components/ui/loading"
import {
    Box, Button, Group, NumberInput, Stack, Select, Table, Text, Alert
} from "@mantine/core"
import {
    getContactList, getInvoiceList, getPaymentList, insertPayment, editPayment
} from "@/lib/IO"

const formatter = currencyFormatter(currencyTypes.AED)

function AssignPaymentForm({close}: {close: () => void}) {

    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const fetchingRef = useRef({
        contacts: false,
        sales: false,
        purchases: false,
        Payments: false
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const payments = useSelector((state: RootState) => state.data.payments)

    const [selectedContact, setSelectedContact] = useState<contactStruct | null>(null)
    const [invoicePayments, setInvoicePayments] = useState<{[key: string]: number}>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [sortBy, setSortBy] = useState<keyof invoiceStruct | null>('number')
    const [reverseSortDirection, setReverseSortDirection] = useState(false)
    const [search, setSearch] = useState('')
    const [selectedDirection, setSelectedDirection] = useState<
        'pay-in'|'pay-out'|'refund-in'|'refund-out'
    >('pay-in')

    const form = useForm({
        initialValues: {
            date: new Date(),
            amount: 0,
        },
        validate: {
            date: (value: Date) => (value ? null : "Date is required"),
            amount: (value: number) => (value > 0 ? null : "Amount must be greater than 0"),
        },
    })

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
        if (!payments.didFetch && !fetchingRef.current.Payments) {
            fetchingRef.current.Payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.Payments = false
            })
        }
    }, [
        contacts.didFetch, sales.didFetch, purchases.didFetch, payments.didFetch, fetchingRef, dispatch
    ])

    const paymentsOnAccount = useMemo(() => {
        return payments.data
            .filter(p => p.on_account && p.direction === selectedDirection)
            .reduce((acc, { contact_id, amount, assignments }) => {
                const assignedTotal = Object.values(assignments || {}).reduce((s,v)=>s+v,0)
                const unassigned = amount - assignedTotal
                if (unassigned > 0) {
                    acc[contact_id] = (acc[contact_id]||0) + unassigned
                }
                return acc
            }, {} as Record<string, number>)
    }, [payments.data, selectedDirection])

    const filteredContacts = useMemo(() => {
        return contacts.data.filter(c => paymentsOnAccount[c.id] > 0)
    }, [contacts.data, paymentsOnAccount])

    const allInvoices = useMemo(() => [...sales.data, ...purchases.data], [sales.data, purchases.data])

    const contactInvoices = useMemo(() =>
        allInvoices
            .filter(inv => inv.contact_id === selectedContact?.id)
            .filter(inv =>
                selectedDirection.endsWith('-in')
                    ? inv.type === 'sale'
                    : inv.type === 'purchase'
            ),
        [allInvoices, selectedContact, selectedDirection]
    )

    const handleSubmit = async (values: { date: Date, amount: number }) => {
        setFormError(null)
        dispatch(dataStore.paymentsLoading())

        const totalAssigned = Object.values(invoicePayments).reduce((s, a) => s + a, 0)
        if (Math.abs(totalAssigned - values.amount) > 1) {
            setFormError("Total assigned amount must match the selected amount")
            dispatch(dataStore.paymentsLoaded())
            return
        }

        const onAccount = payments.data
            .filter(p => p.contact_id === selectedContact!.id && p.on_account && p.direction === selectedDirection)
            .sort((a,b)=>a.date - b.date)

        const capacities: Record<string, number> = {}
        onAccount.forEach(p => {
            const used = Object.values(p.assignments || {}).reduce((s, v) => s + v, 0)
            capacities[p.id] = p.amount - used
        })

        const assignmentMap: Record<string, Record<string, number>> = {}
        for (const [invoiceId, toAssign] of Object.entries(invoicePayments)) {
            let remaining = toAssign
            for (const p of onAccount) {
                if (remaining <= 0) break
                const avail = capacities[p.id]
                if (avail <= 0) continue
                const assignAmt = Math.min(avail, remaining)
                capacities[p.id] -= assignAmt
                remaining -= assignAmt
                assignmentMap[p.id] = assignmentMap[p.id] || {}
                assignmentMap[p.id][invoiceId] = (assignmentMap[p.id][invoiceId] || 0) + assignAmt
            }
        }

        try {
            await Promise.all(
                Object.entries(assignmentMap).map(async ([pid, adds]) => {
                    const orig = payments.data.find(p => p.id === pid)!
                    const merged = { ...(orig.assignments || {}), ...adds }
                    return editPayment({ id: pid, assignments: merged })
                })
            )

            await Promise.all(
                Object.entries(invoicePayments).map(([invoiceId, amt]) => {
                    const newPayment: Payment = {
                        date: values.date,
                        amount: amt,
                        source: 'assignment from account',
                        is_future: false,
                        on_account: false,
                        is_assigned: true,
                        direction: onAccount[0].direction,
                        contact_id: selectedContact!.id,
                        company_id: onAccount[0].company_id,
                        id: '',
                        payment_group_id: null,
                        invoice_id: invoiceId,
                        assignments: null
                    }
                    return insertPayment(newPayment, { [invoiceId]: amt })
                })
            )

            dispatch(dataStore.refreshData())
            close()
            form.reset()
        } catch (err: any) {
            setFormError(err.message || 'Assignment failed')
        } finally {
            dispatch(dataStore.paymentsLoaded())
        }
    }

    const handleInvoicePaymentChange = (invoiceId: string, amount: number | string) => {
        const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount
        if (!isNaN(numericAmount)) {
            setInvoicePayments(prev => ({
                ...prev,
                [invoiceId]: numericAmount
            }))
        }
    }

    const filterData = (data: invoiceStruct[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.number.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        )
    }

    const sortData = (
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
    }

    if (Object.values(fetchingRef.current).some(fetching => fetching) || !payments.didFetch) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Receipt size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        Assign Payment on Account
                    </Text>
                </Group>
            </Box>


            <form id="assign-payment-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Text size="lg" fw={600}>Assignment Details</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Payment Direction"
                                data={[
                                    { value:'pay-in', label:'Pay In' },
                                    { value:'pay-out', label:'Pay Out' },
                                    { value:'refund-in', label:'Refund In' },
                                    { value:'refund-out', label:'Refund Out' },
                                ]}
                                value={selectedDirection}
                                onChange={v=>setSelectedDirection(v as any)}
                                searchable={false}
                                radius="md"
                            />

                            <Select
                                label="Contact"
                                placeholder="Select a contact"
                                leftSection={<User2 size={16} className="text-muted-foreground" />}
                                data={filteredContacts.map(c=>({
                                    value: c.id,
                                    label:`${c.name} (${formatter.format(paymentsOnAccount[c.id])} on account)`
                                }))}
                                searchable
                                radius="md"
                                onChange={(value) => {
                                    const contact = filteredContacts.find(c=>c.id===value)
                                    setSelectedContact(contact||null)
                                    setInvoicePayments({})
                                    form.setFieldValue('amount',0)
                                }}
                            />

                            <DateInput
                                label="Assignment Date"
                                placeholder="Select date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps("date")}
                            />

                            <NumberInput
                                label="Amount to Assign"
                                placeholder="Enter amount to assign"
                                prefix="AED "
                                thousandSeparator=","
                                radius="md"
                                max={selectedContact ? paymentsOnAccount[selectedContact.id] : 0}
                                {...form.getInputProps("amount")}
                            />
                        </Stack>
                    </Box>

                    {formError && (
                        <Alert icon={<AlertCircle size="1rem" />} title="Error" color="red">
                            {formError}
                        </Alert>
                    )}

                    {selectedContact && (
                        <Box
                            className="bg-white rounded-lg p-4"
                            style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                        >
                            <Group gap="xs" mb="md">
                                <Receipt size={18} className="text-muted-foreground" />
                                <Text size="lg" fw={600}>Outstanding Invoices</Text>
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
                                                <Text size="sm" fw={500}>Amount to Pay</Text>
                                            </Table.Th>
                                        </Table.Tr>
                                    </Table.Thead>
                                    <Table.Tbody>
                                        {sortData(
                                            contactInvoices.filter(invoice => invoice.outstanding > 0),
                                            sortBy,
                                            reverseSortDirection,
                                            search
                                        ).map((invoice) => {
                                            const paymentAmount = invoicePayments[invoice.id] || 0
                                            const isOverLimit = paymentAmount > invoice.outstanding

                                            return (
                                                <Table.Tr
                                                    key={invoice.id}
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => pushDrawer({
                                                        content: <InvoiceView invoiceId={invoice.id} hide />
                                                    })
                                                }
                                                >
                                                    <Table.Td>
                                                        <Group gap="xs">
                                                            <ExternalLink size={14} className="text-gray-400" />
                                                            {invoice.number}
                                                        </Group>
                                                    </Table.Td>
                                                    <Table.Td>{formatter.format(invoice.amount)}</Table.Td>
                                                    <Table.Td>{formatter.format(invoice.outstanding)}</Table.Td>
                                                    <Table.Td onClick={(e) => e.stopPropagation()}>
                                                        <Stack gap="xs">
                                                            <NumberInput
                                                                placeholder="Amount"
                                                                min={0}
                                                                size="xs"
                                                                radius="md"
                                                                value={paymentAmount}
                                                                onChange={(value) => (
                                                                    handleInvoicePaymentChange(invoice.id, value || 0)
                                                                )}
                                                            />
                                                            {isOverLimit && (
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
                                </Table>
                            </Box>
                        </Box>
                    )}
                </Stack>
            </form>

        </Stack>
    )
}

function SubmitButton() {
    const loading = useSelector((state: RootState) => state.data.payments.loading)
    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="assign-payment-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                Assign Payment
            </Button>
        </Group>
    )
}

export default function AssignPaymentWithFooter({close}: {close: () => void}) {
    return {
        content: <AssignPaymentForm
            close={close}
        />,
        footer: <SubmitButton />
    }
}
