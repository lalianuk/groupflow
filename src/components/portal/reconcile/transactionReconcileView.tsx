import { useEffect, useRef, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { bankAccountStruct, ledgerStruct, currencyTypes } from '@/lib/interface'
import { hasEditAccess } from '@/lib/auth/authorization'
import { currencyFormatter } from '@/lib/utils'
import Loading from '@/components/ui/loading'
import { getChartOfAccountsList, getPaymentList } from '@/lib/IO'
import { Stack, Group, Text, Box, Badge, Button } from '@mantine/core'
import {
    FileText, Calendar, DollarSign, BarChart3, ArrowRightLeft, Info
} from 'lucide-react'

interface Props {
    transactionIds: string[]
    accountId: string
    remove: (transactions: (bankAccountStruct | ledgerStruct)[]) => void
}

const formatter = currencyFormatter(currencyTypes.AED)

export default function TransactionReconcileView({ transactionIds, accountId, remove }: Props) {
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        chart: false,
        payments: false
    })

    const chart = useSelector((state: RootState) => state.data.chart)
    const payments = useSelector((state: RootState) => state.data.payments)
    const accounts = useSelector((state: RootState) => state.data.accounts)

    const transactions: (bankAccountStruct | ledgerStruct)[] = useMemo(() => {
        return accounts[accountId]?.data?.filter(t => transactionIds.includes(t.id)) || []
    }, [accounts, accountId, transactionIds])

    const transaction = transactions[0]
    const isSingleTransaction = transactions.length === 1
    const canEdit = useMemo(() => hasEditAccess('reconciliation'), [])

    useEffect(() => {
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
    }, [chart.didFetch, payments.didFetch, dispatch])

    const reconciliationAnalysis = useMemo(() => {
        if (isSingleTransaction) return null

        const chartReconciled = transactions.filter(t => !!t.chart_id)
        const paymentReconciled = transactions.filter(t =>
            t.payment_allocations && Object.keys(t.payment_allocations as any).length > 0
        )
        const unreconciled = transactions.filter(t =>
            !t.chart_id && (!t.payment_allocations || Object.keys(t.payment_allocations as any).length === 0)
        )

        return {
            chartReconciled,
            paymentReconciled,
            unreconciled,
            hasChartReconciled: chartReconciled.length > 0,
            hasPaymentReconciled: paymentReconciled.length > 0,
            hasUnreconciled: unreconciled.length > 0,
            hasMixed: (chartReconciled.length > 0 ? 1 : 0) + (paymentReconciled.length > 0 ? 1 : 0) + (unreconciled.length > 0 ? 1 : 0) > 1
        }
    }, [transactions, isSingleTransaction])

    if (Object.values(fetchingRef.current).some(fetching => fetching)) {
        return <Loading />
    }

    if (!transaction) return null

    if (isSingleTransaction) {
        const isChartReconciled = !!transaction.chart_id
        const hasPaymentAllocations = transaction.payment_allocations &&
            Object.keys(transaction.payment_allocations as any).length > 0
        const isReconciled = isChartReconciled || hasPaymentAllocations
        const chartAccount = chart.data.find(c => c.id === transaction.chart_id)

        return (
            <Stack gap="lg" px="md">
                <Box py="md">
                    <Text size="xl" fw={700}>Transaction Reconciliation</Text>
                </Box>

                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Info size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Transaction Details</Text>
                    </Group>

                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Calendar size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Date:</Text>
                            <Text size="sm">
                                {new Date(transaction.date).toISOString().split("T")[0]}
                            </Text>
                        </Group>

                        <Group gap="xs" align="flex-start">
                            <FileText size={16} className="text-muted-foreground mt-1" />
                            <Text size="sm" fw={500} w={120}>Description:</Text>
                            <Text size="sm" style={{ flex: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                {transaction.description}
                            </Text>
                        </Group>

                        <Group gap="xs" align="center">
                            <DollarSign size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Amount:</Text>
                            <Text size="sm" fw={600}>
                                {formatter.format(transaction.amount)}
                            </Text>
                        </Group>

                        {transaction.project_id && (
                            <Group gap="xs" align="center">
                                <FileText size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Project ID:</Text>
                                <Text size="sm">{transaction.project_id}</Text>
                            </Group>
                        )}

                        {(transaction as ledgerStruct).employee_id && (
                            <Group gap="xs" align="center">
                                <FileText size={16} className="text-muted-foreground" />
                                <Text size="sm" fw={500} w={120}>Employee ID:</Text>
                                <Text size="sm">{(transaction as ledgerStruct).employee_id}</Text>
                            </Group>
                        )}
                    </Stack>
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
                                {isChartReconciled ? 'Chart Reconciled' : hasPaymentAllocations ? 'Payment Allocated' : 'Unreconciled'}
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
                                    <Text size="sm">
                                        {chartAccount.category.charAt(0).toUpperCase() + chartAccount.category.slice(1)}
                                    </Text>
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

                {hasPaymentAllocations && (
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <ArrowRightLeft size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Payment Allocations</Text>
                        </Group>

                        <Stack gap="md">
                            <Group gap="xs" align="center">
                                <Text size="sm" fw={500} w={120}>Total Allocations:</Text>
                                <Badge variant="outline" color="blue">
                                    {Object.keys(transaction.payment_allocations as any).length} allocation(s)
                                </Badge>
                            </Group>

                            <Stack gap="xs">
                                {Object.entries(transaction.payment_allocations as Record<string, number>).map(([paymentId, amount]) => {
                                    const payment = payments.data.find(p => p.id === paymentId)
                                    return (
                                        <Group key={paymentId} gap="xs" justify="space-between" p="xs" style={{ backgroundColor: 'var(--mantine-color-gray-0)', borderRadius: '4px' }}>
                                            <Group gap="xs">
                                                <ArrowRightLeft size={14} className="text-muted-foreground" />
                                                <Text size="sm">
                                                    {payment ? payment.source : `Payment ${paymentId.slice(0, 8)}...`}
                                                </Text>
                                            </Group>
                                            <Text size="sm" fw={500}>
                                                {formatter.format(amount)}
                                            </Text>
                                        </Group>
                                    )
                                })}
                            </Stack>
                        </Stack>
                    </Box>
                )}

                {canEdit && (
                    <Group justify="flex-end">
                        <Button
                            color="red"
                            variant="outline"
                            radius="md"
                            onClick={() => remove(transactions)}
                        >
                            Unreconcile Transaction
                        </Button>
                    </Group>
                )}
            </Stack>
        )
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Text size="xl" fw={700}>
                    Multiple Transactions Selected ({transactionIds.length})
                </Text>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Info size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Transaction Summary ({transactions.length})</Text>
                </Group>

                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Date Range:</Text>
                        <Text size="sm">
                            {new Date(Math.min(...transactions.map(t => new Date(t.date).getTime()))).toISOString().split("T")[0]} - {new Date(Math.max(...transactions.map(t => new Date(t.date).getTime()))).toISOString().split("T")[0]}
                        </Text>
                    </Group>

                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Total Amount:</Text>
                        <Text size="sm" fw={600}>
                            {formatter.format(transactions.reduce((sum, t) => sum + t.amount, 0))}
                        </Text>
                    </Group>

                    <Stack gap="xs">
                        <Text size="sm" fw={500}>Transaction List:</Text>
                        {transactions.slice(0, 5).map(t => (
                            <Text key={t.id} size="xs" c="dimmed" style={{ paddingLeft: '16px' }}>
                                • {new Date(t.date).toISOString().split("T")[0]} - {formatter.format(t.amount)}
                                <br />
                                <span style={{ paddingLeft: '20px', fontSize: '11px' }}>
                                    {t.description.slice(0, 50)}{t.description.length > 50 ? '...' : ''}
                                </span>
                            </Text>
                        ))}
                        {transactions.length > 5 && (
                            <Text size="xs" c="dimmed" style={{ paddingLeft: '16px' }}>
                                ... and {transactions.length - 5} more transactions
                            </Text>
                        )}
                    </Stack>
                </Stack>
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
                    {reconciliationAnalysis?.hasMixed ? (
                        <>
                            <Group gap="xs" align="center">
                                <Text size="sm" fw={500} w={120}>Status:</Text>
                                <Badge variant="outline" color="orange" size="md" radius="sm">
                                    Mixed Reconciliation States
                                </Badge>
                            </Group>

                            <Stack gap="sm">
                                {reconciliationAnalysis.hasChartReconciled && (
                                    <Group gap="xs" align="center" p="xs" style={{ backgroundColor: 'var(--mantine-color-green-0)', borderRadius: '4px' }}>
                                        <Badge variant="light" color="green" size="sm">Chart Reconciled</Badge>
                                        <Text size="sm">{reconciliationAnalysis.chartReconciled.length} transaction(s)</Text>
                                    </Group>
                                )}

                                {reconciliationAnalysis.hasPaymentReconciled && (
                                    <Group gap="xs" align="center" p="xs" style={{ backgroundColor: 'var(--mantine-color-blue-0)', borderRadius: '4px' }}>
                                        <Badge variant="light" color="blue" size="sm">Payment Allocated</Badge>
                                        <Text size="sm">{reconciliationAnalysis.paymentReconciled.length} transaction(s)</Text>
                                    </Group>
                                )}

                                {reconciliationAnalysis.hasUnreconciled && (
                                    <Group gap="xs" align="center" p="xs" style={{ backgroundColor: 'var(--mantine-color-orange-0)', borderRadius: '4px' }}>
                                        <Badge variant="light" color="orange" size="sm">Unreconciled</Badge>
                                        <Text size="sm">{reconciliationAnalysis.unreconciled.length} transaction(s)</Text>
                                    </Group>
                                )}
                            </Stack>
                        </>
                    ) : (
                        <>
                            <Group gap="xs" align="center">
                                <Text size="sm" fw={500} w={120}>Status:</Text>
                                <Badge
                                    variant="outline"
                                    color={
                                        reconciliationAnalysis?.hasChartReconciled ? 'green' :
                                        reconciliationAnalysis?.hasPaymentReconciled ? 'blue' : 'orange'
                                    }
                                    size="md"
                                    radius="sm"
                                >
                                    {reconciliationAnalysis?.hasChartReconciled ? 'All Chart Reconciled' :
                                     reconciliationAnalysis?.hasPaymentReconciled ? 'All Payment Allocated' : 'All Unreconciled'}
                                </Badge>
                            </Group>

                            {reconciliationAnalysis?.hasChartReconciled && (
                                <Group gap="xs" align="center">
                                    <Text size="sm" fw={500} w={120}>Chart Account:</Text>
                                    <Text size="sm">
                                        {(() => {
                                            const chartIds = [...new Set(reconciliationAnalysis.chartReconciled.map(t => t.chart_id))]
                                            if (chartIds.length === 1) {
                                                const chartAccount = chart.data.find(c => c.id === chartIds[0])
                                                return chartAccount ? `${chartAccount.code} - ${chartAccount.name}` : 'Unknown Chart Account'
                                            }
                                            return `Multiple Chart Accounts (${chartIds.length})`
                                        })()}
                                    </Text>
                                </Group>
                            )}
                        </>
                    )}
                </Stack>
            </Box>

            {reconciliationAnalysis?.hasPaymentReconciled && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <ArrowRightLeft size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Payment Allocations Summary</Text>
                    </Group>

                    <Stack gap="md">
                        <Group gap="xs" align="center">
                            <Text size="sm" fw={500} w={120}>Transactions with Payments:</Text>
                            <Badge variant="outline" color="blue">
                                {reconciliationAnalysis.paymentReconciled.length} transaction(s)
                            </Badge>
                        </Group>

                        <Stack gap="xs">
                            {reconciliationAnalysis.paymentReconciled.slice(0, 3).map(transaction => {
                                const allocations = transaction.payment_allocations as Record<string, number>
                                return (
                                    <Box key={transaction.id} p="xs" style={{ backgroundColor: 'var(--mantine-color-gray-0)', borderRadius: '4px' }}>
                                        <Text size="sm" fw={500} mb="xs">
                                            {new Date(transaction.date).toISOString().split("T")[0]} - {formatter.format(transaction.amount)}
                                        </Text>
                                        <Stack gap={2}>
                                            {Object.entries(allocations).map(([paymentId, amount]) => {
                                                const payment = payments.data.find(p => p.id === paymentId)
                                                return (
                                                    <Group key={paymentId} gap="xs" justify="space-between" style={{ paddingLeft: '12px' }}>
                                                        <Text size="xs" c="dimmed">
                                                            {payment ? payment.source : `Payment ${paymentId.slice(0, 8)}...`}
                                                        </Text>
                                                        <Text size="xs" fw={500}>
                                                            {formatter.format(amount)}
                                                        </Text>
                                                    </Group>
                                                )
                                            })}
                                        </Stack>
                                    </Box>
                                )
                            })}
                            {reconciliationAnalysis.paymentReconciled.length > 3 && (
                                <Text size="xs" c="dimmed" style={{ paddingLeft: '12px' }}>
                                    ... and {reconciliationAnalysis.paymentReconciled.length - 3} more transactions with payment allocations
                                </Text>
                            )}
                        </Stack>
                    </Stack>
                </Box>
            )}

            {canEdit && (
                <Group justify="flex-end">
                    <Button
                        color="red"
                        variant="outline"
                        radius="md"
                        onClick={() => remove(transactions)}
                    >
                        Unreconcile All ({transactionIds.length})
                    </Button>
                </Group>
            )}
        </Stack>
    )
}