import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { currencyTypes, invoiceStruct } from '@/lib/interface'
import { unreconcileItem } from '@/lib/IO'
import { Stack, Group, Text, Button, Box } from '@mantine/core'
import { Trash2, AlertTriangle, Calendar, Receipt, FileText, DollarSign } from 'lucide-react'
import { currencyFormatter } from '@/lib/utils'

const formatter = currencyFormatter(currencyTypes.AED)

export default function InvoiceUnreconcile({ invoices, onClose }: {
    invoices: invoiceStruct[]
    onClose: () => void
}) {
    const invoice = invoices[0]
    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    const handleUnreconcile = () => {
        setLoading(true)
        const ids = invoices.map(inv => inv.id)
        dispatch(dataStore.updateInvoiceReconciliation({
            id: ids,
            chart_id: null
        }))
        dispatch(dataStore.markOptimisticUpdate())
        setLoading(false)

        unreconcileItem('invoice', ids).catch((error) => {
            invoices.forEach(inv => {
                dispatch(dataStore.updateInvoiceReconciliation({
                    id: [inv.id],
                    chart_id: inv.chart_id
                }))
            })
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>
                        {invoices.length === 1 ? 'Remove Invoice Reconciliation' : `Remove Batch Reconciliation (${invoices.length} invoices)`}
                    </Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text size='sm'>Invoice Number: {invoice.number}</Text>
                    </Group>

                    <Group gap="xs">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size='sm'>Amount: {formatter.format(invoice.amount)}</Text>
                    </Group>

                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size='sm'>Date: {new Date(invoice.date).toISOString().split('T')[0]}</Text>
                    </Group>

                    <Group gap="xs">
                        <FileText size={16} className="text-muted-foreground" />
                        <Text size='sm'>Description: {invoice.item}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <AlertTriangle size={18} className="text-orange-500" />
                    <Text size="lg" fw={600}>Confirm Removal</Text>
                </Group>
                <Stack gap="md" align="center" pt="md">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to remove the reconciliation for {invoices.length === 1 ? 'this invoice' : `all ${invoices.length} selected invoices`}.
                    </Text>

                    <Group gap="md">
                        <Button
                            variant="subtle"
                            color="gray"
                            radius="md"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleUnreconcile}
                            loading={loading}
                            disabled={loading}
                            variant="filled"
                            radius="md"
                            color="red"
                            leftSection={<Trash2 size={16} />}
                        >
                            {invoices.length === 1 ? 'Remove Reconciliation' : `Remove All (${invoices.length})`}
                        </Button>
                    </Group>
                </Stack>
            </Box>
        </Stack>
    )
}