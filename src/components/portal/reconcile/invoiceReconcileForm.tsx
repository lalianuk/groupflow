import { currencyTypes, invoiceStruct } from "@/lib/interface"
import { reconcileItem } from "@/lib/IO"
import { currencyFormatter } from "@/lib/utils"
import { dataStore } from "@/redux/dataSlice"
import { RootState } from "@/redux/store"
import { Stack, Select, Button, Text, Group, Box } from "@mantine/core"
import { useForm } from "@mantine/form"
import { useMemo } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Receipt, BarChart3, Calendar, DollarSign, CircleUser, Building2 } from 'lucide-react'

const formatter = currencyFormatter(currencyTypes.AED)

export default function InvoiceReconcileForm({ invoices }: { invoices: invoiceStruct[] }) {
    const invoice = invoices[0]
    const dispatch = useDispatch()
    const chart = useSelector((state: RootState) => state.data.chart)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)

    const categoryOptions = useMemo(() => {
        if (!chart.didFetch) return []
        const groupedData = chart.data.reduce((acc, c) => {
            const category = c.category.charAt(0).toUpperCase() + c.category.slice(1)
            if (invoice.type === 'sale' && c.category !== 'revenue') return acc
            if (invoice.type === 'purchase' && c.category !== 'expense') return acc
            if (!acc[category]) {
                acc[category] = []
            }
            acc[category].push({
                value: c.id,
                label: `${c.code} - ${c.name}`
            })
            return acc
        }, {} as Record<string, Array<{ value: string, label: string }>>)

        return Object.entries(groupedData).map(([group, items]) => ({ group, items }))
    }, [chart, invoice.type])

    const contact = useMemo(() => (
        contacts.data.find(c => c.id === invoice.contact_id)
    ), [contacts.data, invoice.contact_id])

    const company = useMemo(() => (
        companies.data.find(c => c.id === invoice.company_id)
    ), [companies.data, invoice.company_id])

    const form = useForm({
        initialValues: { chart_id: '' },
        validate: {
            chart_id: (value: string) => (!value ? 'Chart account is required' : null)
        }
    })

    const handleSubmit = (values: { chart_id: string }) => {
        const ids = invoices.map(inv => inv.id)
        dispatch(dataStore.updateInvoiceReconciliation({
            id: ids,
            chart_id: values.chart_id
        }))
        dispatch(dataStore.markOptimisticUpdate())
        reconcileItem('invoice', ids, values.chart_id).catch(() => {
            dispatch(dataStore.updateInvoiceReconciliation({
                id: ids,
                chart_id: null
            }))
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Receipt size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {invoices.length === 1 ? 'Reconcile Invoice' : `Batch Reconcile (${invoices.length} invoices)`}
                    </Text>
                </Group>
                <Text size="sm" c="dimmed">
                    Assign {invoices.length === 1 ? 'this invoice' : 'all selected invoices'} to {invoice.type === 'sale' ? 'a revenue' : 'an expense'} head
                </Text>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Receipt size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>
                        {invoices.length === 1 ? 'Invoice Details' : `Selected Invoices (${invoices.length})`}
                    </Text>
                </Group>

                {invoices.length === 1 ? (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Receipt size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Invoice:</Text>
                            <Text size="sm">{invoice.number}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Text size="sm" fw={500} w={100}>Type:</Text>
                            <Text size="sm">{invoice.type === 'sale' ? 'Sale' : 'Purchase'}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Date:</Text>
                            <Text size="sm">
                                {new Date(invoice.date).toISOString().split('T')[0]}
                            </Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <DollarSign size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Amount:</Text>
                            <Text size="sm" fw={600}>{formatter.format(invoice.amount)}</Text>
                        </Group>

                        {contact && (
                            <Group gap="xs" align="center">
                                <CircleUser size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={100}>Contact:</Text>
                                <Text size="sm">{contact.name}</Text>
                            </Group>
                        )}

                        {company && (
                            <Group gap="xs" align="center">
                                <Building2 size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={100}>Company:</Text>
                                <Text size="sm">{company.name}</Text>
                            </Group>
                        )}
                    </Stack>
                ) : (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <DollarSign size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Total Amount:</Text>
                            <Text size="sm" fw={600}>
                                {formatter.format(invoices.reduce((sum, inv) => sum + inv.amount, 0))}
                            </Text>
                        </Group>
                        <Text size="sm" c="dimmed">
                            {invoices.length} {invoice.type === 'sale' ? 'sales' : 'purchase'} invoices selected
                        </Text>
                        <Stack gap="xs" mt="sm">
                            {invoices.slice(0, 3).map(inv => (
                                <Text key={inv.id} size="xs" c="dimmed">
                                    • {inv.number} - {formatter.format(inv.amount)}
                                </Text>
                            ))}
                            {invoices.length > 3 && (
                                <Text size="xs" c="dimmed">... and {invoices.length - 3} more</Text>
                            )}
                        </Stack>
                    </Stack>
                )}
            </Box>

            <form onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <BarChart3 size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Chart Assignment</Text>
                        </Group>

                        <Select
                            label={`${invoice.type === 'sale' ? 'Revenue' : 'Expense'} Head`}
                            placeholder="Select an account"
                            data={categoryOptions}
                            searchable
                            radius="md"
                            allowDeselect={false}
                            {...form.getInputProps('chart_id')}
                        />
                    </Box>

                    <Group justify="flex-end">
                        <Button
                            type="submit"
                            color="indigo"
                            radius="md"
                            variant="outline"
                        >
                            {invoices.length === 1 ? 'Reconcile Invoice' : `Reconcile All (${invoices.length})`}
                        </Button>
                    </Group>
                </Stack>
            </form>
        </Stack>
    )
}
