import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { bankAccountStruct, currencyTypes, ledgerStruct } from '@/lib/interface'
import { unreconcileItem } from '@/lib/IO'
import { Stack, Group, Text, Button, Box } from '@mantine/core'
import { Trash2, AlertTriangle, Calendar, Receipt, FileText, DollarSign } from 'lucide-react'
import { currencyFormatter } from '@/lib/utils'

interface Props {
    type: 'statements' | 'ledgers'
    accountId: string
    transactions: (bankAccountStruct | ledgerStruct)[]
    onClose: () => void
}

const formatter = currencyFormatter(currencyTypes.AED)

export default function TransactionUnreconcile({ type, transactions, accountId, onClose }: Props) {
    const transaction = transactions[0]

    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    const handleUnreconcile = () => {
        setLoading(true)
        const ids = transactions.map(t => t.id)

        dispatch(dataStore.updateTransactionReconciliation({
            accountId,
            transactionId: ids,
            chart_id: null,
            payment_allocations: null
        }))
        dispatch(dataStore.markOptimisticUpdate())
        setLoading(false)

        unreconcileItem(type, ids).catch(() => {
            transactions.forEach(t => {
                dispatch(dataStore.updateTransactionReconciliation({
                    accountId,
                    transactionId: [t.id],
                    chart_id: t.chart_id,
                    payment_allocations: t.payment_allocations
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
                        {transactions.length === 1 ? 'Remove Transaction Reconciliation' : `Remove Batch Reconciliation (${transactions.length} transactions)`}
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
                        <Text size='sm'>Description: {transaction.description}</Text>
                    </Group>

                    <Group gap="xs">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size='sm'>Amount: {formatter.format(transaction.amount)}</Text>
                    </Group>

                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size='sm'>Date: {new Date(transaction.date).toISOString().split('T')[0]}</Text>
                    </Group>

                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs">
                    <AlertTriangle size={18} className="text-orange-500" />
                    <Text size="lg" fw={600}>Confirm Removal</Text>
                </Group>
                <Stack gap="md" align="center" pt="md">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to remove the reconciliation for {transactions.length === 1 ? 'this transaction' : `all ${transactions.length} selected transactions`}.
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
                            {transactions.length === 1 ? 'Remove Reconciliation' : `Remove All (${transactions.length})`}
                        </Button>
                    </Group>
                </Stack>
            </Box>
        </Stack>
    )
}