import { useEffect, useRef, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { currencyTypes, invoiceStruct } from '@/lib/interface'
import { hasEditAccess } from '@/lib/auth/authorization'
import { currencyFormatter } from '@/lib/utils'
import Loading from '@/components/ui/loading'
import { getChartOfAccountsList, getContactList, getCompanyList } from '@/lib/IO'
import { Stack, Group, Text, Box, Badge, Button } from '@mantine/core'
import {
    Receipt, Calendar, DollarSign, FileText, BarChart3, Building2, CircleUser, Info
} from 'lucide-react'

interface Props {
    invoiceIds: string[]
    remove: (invoices: invoiceStruct[]) => void
}

const formatter = currencyFormatter(currencyTypes.AED)

export default function InvoiceReconcileView({ invoiceIds, remove }: Props) {
    const invoiceId = invoiceIds[0]
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        chart: false,
        contacts: false,
        companies: false
    })

    const chart = useSelector((state: RootState) => state.data.chart)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const invoices: invoiceStruct[] = useMemo(() => {
        return [...sales.data, ...purchases.data].filter(i => invoiceIds.includes(i.id))
    }, [sales.data, purchases.data, invoiceIds])

    const invoice = invoices[0]
    const canEdit = useMemo(() => hasEditAccess('reconciliation'), [])

    useEffect(() => {
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
            })
        }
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
    }, [chart.didFetch, contacts.didFetch, companies.didFetch, dispatch])

    const isReconciled = !!invoice?.chart_id
    const chartAccount = useMemo(() => (
        chart.data.find(c => c.id === invoice?.chart_id)
    ), [chart.data, invoice?.chart_id])
    const contact = useMemo(() => (
        contacts.data.find(c => c.id === invoice?.contact_id)
    ), [contacts.data, invoice?.contact_id])
    const company = useMemo(() => (
        companies.data.find(c => c.id === invoice?.company_id)
    ), [companies.data, invoice?.company_id])

    if (Object.values(fetchingRef.current).some(fetching => fetching) || !contacts.didFetch) {
        return <Loading />
    }

    if (!invoice) return null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Text size="xl" fw={700}>
                    {invoiceIds.length === 1 ? 'Invoice Reconciliation' : `Multiple Invoices Selected (${invoiceIds.length})`}
                </Text>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <Info size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>
                            {invoices.length === 1 ? 'Invoice Details' : `Invoice Summary (${invoices.length})`}
                        </Text>
                    </Group>
                    {invoices.length === 1 && (
                        <Badge
                            variant="outline"
                            color={invoice.type === 'sale' ? 'green' : 'blue'}
                            radius="md"
                        >
                            {invoice.type === 'sale' ? 'Sale' : 'Purchase'}
                        </Badge>
                    )}
                </Group>

                {invoices.length === 1 ? (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Receipt size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Invoice Number:</Text>
                            <Text size="sm">{invoice.number}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Issue Date:</Text>
                            <Text size="sm">{new Date(invoice.date).toISOString().split("T")[0]}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Due Date:</Text>
                            <Text size="sm">{new Date(invoice.due).toISOString().split("T")[0]}</Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <DollarSign size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Amount:</Text>
                            <Text size="sm" fw={600}>{formatter.format(invoice.amount)}</Text>
                        </Group>

                        {contact && (
                            <Group gap="xs" align="center">
                                <CircleUser size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Contact:</Text>
                                <Text size="sm">{contact.name}</Text>
                            </Group>
                        )}

                        {company && (
                            <Group gap="xs" align="center">
                                <Building2 size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Company:</Text>
                                <Text size="sm">{company.name}</Text>
                            </Group>
                        )}

                        {invoice.item && (
                            <Group gap="xs" align="flex-start">
                                <FileText size={16} className="text-muted-foreground mt-1" />
                                <Text size="sm" fw={500} w={120}>Description:</Text>
                                <Text size="sm" style={{ flex: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                    {invoice.item}
                                </Text>
                            </Group>
                        )}
                    </Stack>
                ) : (
                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <DollarSign size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Total Amount:</Text>
                            <Text size="sm" fw={600}>
                                {formatter.format(invoices.reduce((sum, inv) => sum + inv.amount, 0))}
                            </Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <Receipt size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Type:</Text>
                            <Text size="sm">{invoice.type === 'sale' ? 'Sales' : 'Purchase'} invoices</Text>
                        </Group>

                        <Stack gap="xs">
                            <Text size="sm" fw={500}>Invoice List:</Text>
                            {invoices.slice(0, 5).map(inv => (
                                <Text key={inv.id} size="xs" c="dimmed" style={{ paddingLeft: '16px' }}>
                                    • {inv.number} - {formatter.format(inv.amount)} ({new Date(inv.date).toISOString().split("T")[0]})
                                </Text>
                            ))}
                            {invoices.length > 5 && (
                                <Text size="xs" c="dimmed" style={{ paddingLeft: '16px' }}>
                                    ... and {invoices.length - 5} more invoices
                                </Text>
                            )}
                        </Stack>
                    </Stack>
                )}
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <BarChart3 size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Reconciliation Status</Text>
                </Group>

                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Status:</Text>
                        <Badge
                            variant="outline"
                            color={isReconciled ? 'green' : 'orange'}
                            size="md"
                            radius="sm"
                        >
                            {isReconciled ? 'Reconciled' : 'Unreconciled'}
                        </Badge>
                    </Group>

                    {chartAccount && (
                        <>
                            <Group gap="xs" align="center">
                                <Text size="sm" fw={500} w={120}>Chart Account:</Text>
                                <Text size="sm">{chartAccount.code} - {chartAccount.name}</Text>
                            </Group>
                            <Group gap="xs" align="center">
                                <Text size="sm" fw={500} w={120}>Category:</Text>
                                <Text size="sm">{chartAccount.category.charAt(0).toUpperCase() + chartAccount.category.slice(1)}</Text>
                            </Group>
                            {chartAccount.description && (
                                <Group gap="xs" align="flex-start">
                                    <Text size="sm" fw={500} w={120}>Description:</Text>
                                    <Text size="sm" style={{ flex: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                        {chartAccount.description}
                                    </Text>
                                </Group>
                            )}
                        </>
                    )}
                </Stack>
            </Box>

            {canEdit && (
                <Group justify="flex-end">
                    <Button
                        color="red"
                        variant="outline"
                        radius="md"
                        onClick={() => remove([...sales.data, ...purchases.data].filter(i => invoiceIds.includes(i.id)))}
                    >
                        {invoiceIds.length === 1 ? 'Unreconcile Invoice' : `Unreconcile All (${invoiceIds.length})`}
                    </Button>
                </Group>
            )}
        </Stack>
    )
}