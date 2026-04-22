import { useMemo, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { Paper, Stack, Group, Text, Box, Table, Badge } from '@mantine/core'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import PaymentView from '@/components/portal/payments/paymentView'
import { dataStore } from '@/redux/dataSlice'
import { numberFormatter } from '@/lib/utils'
import { generatePaymentPDF } from '@/lib/pdfExport/paymentPDF'
import { getPaymentList } from '@/lib/IO'
import Loading from '@/components/ui/loading'

export default function RecentPaymentsCard({ type }: { type: 'recent' | 'scheduled' }) {
    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const payments = useSelector((state: RootState) => state.data.payments)

    useEffect(() => {
        if (!payments.didFetch) {
            getPaymentList().then((res) => {
                dispatch(dataStore.setPayments(res))
            })
        }
    }, [payments.didFetch, dispatch])

    const filteredPayments = useMemo(() => {
        if (!payments.didFetch) return []
        return payments.data
            .filter(payment => payment.payment_group_id == null)
            .filter(payment => type === 'scheduled' ? payment.is_future : !payment.is_future)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 5)
    }, [payments, type])

    if (!payments.didFetch) {
        return <Loading />
    }

    return (
        <Paper radius="md" withBorder style={{overflow: 'hidden'}}>
            <Stack gap={0} h={300}>
                <Group justify="space-between" align="center" p="md" h={60}>
                    <Text fw={500}>
                        {type === 'recent' ? 'Recent Payments' : 'Upcoming Payments'}
                    </Text>
                </Group>

                <Box style={{ overflowX: 'auto' }} pt={0} px='xs'>
                    {filteredPayments.length === 0 ? (
                        <Text size="sm" c="dimmed" ta="center" pt="md">No payments found</Text>
                    ) : (
                        <Table highlightOnHover>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>
                                        <Text size="sm" fw={600}>Type</Text>
                                    </Table.Th>
                                    <Table.Th>
                                        <Text size="sm" fw={600}>Date</Text>
                                    </Table.Th>
                                    <Table.Th>
                                        <Text size="sm" fw={600}>Contact</Text>
                                    </Table.Th>
                                    <Table.Th>
                                        <Text ta="right" size="sm" fw={600}>Amount</Text>
                                    </Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {filteredPayments.map((payment) => (
                                    <Table.Tr
                                        key={payment.id}
                                        onClick={() => {
                                            pushDrawer({
                                                content: <PaymentView paymentId={payment.id} />,
                                                exportOverview: () => generatePaymentPDF(payment)
                                            })
                                        }}
                                        style={{ cursor: 'pointer' }}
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
                                            <Text size="sm" style={{whiteSpace: 'nowrap'}}>
                                                {new Date(payment.date).toISOString().split('T')[0]}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm">
                                                {payment.contact}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td align="right">
                                            <Text size="sm" style={{whiteSpace: 'nowrap'}}>
                                                AED {numberFormatter(Math.abs(payment.amount))}
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    )}
                </Box>
            </Stack>
        </Paper>
    )
}
