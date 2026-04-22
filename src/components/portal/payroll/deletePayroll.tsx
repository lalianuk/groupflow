import { useMemo, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { deletePayroll } from '@/lib/IO'
import { currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import { Stack, Text, Group, Button, Box } from '@mantine/core'
import { AlertTriangle, Trash2, DollarSign, Calendar, Users } from 'lucide-react'

interface Props {
    payrollId: string
    close: () => void
}

export default function DeletePayroll({ payrollId, close }: Props) {
    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    const payrolls = useSelector((state: RootState) => state.data.payrolls)

    const payroll = useMemo(() => {
        return payrolls.data.find(p => p.id === payrollId)!
    }, [payrollId, payrolls.data])

    const handleDelete = async () => {
        try {
            setLoading(true)
            dispatch(dataStore.payrollsLoading())
            await deletePayroll(payroll.id)
            dispatch(dataStore.refreshData())
            close()
            dispatch(dataStore.payrollsLoaded())
        } catch (error) {
            console.error('Error deleting payroll:', error)
        } finally {
            setLoading(false)
        }
    }

    if (!payroll) {
        return null
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Payroll</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text>Period: {payroll.period_description}</Text>
                    </Group>

                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text>
                            Payment Date: {new Date(payroll.payment_date).toISOString().split('T')[0]}
                            </Text>
                    </Group>

                    <Group gap="xs">
                        <Users size={16} className="text-muted-foreground" />
                        <Text>Employees: {payroll.employees.length} employees</Text>
                    </Group>

                    <Group gap="xs">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text>Total Amount: {currencyFormatter(currencyTypes.AED).format(payroll.total_amount)}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" ta="center" maw={400}>
                        This action cannot be undone. Deleting this payroll will permanently remove:
                    </Text>

                    <Stack gap="xs" maw={400}>
                        <Text size="sm" pl="md">
                            • All payroll calculation details
                        </Text>
                        <Text size="sm" pl="md">
                            • Employee payroll records for this period
                        </Text>
                        <Text size="sm" pl="md">
                            • Related ledger transactions (if any)
                        </Text>
                        <Text size="sm" fw={600} c="red" mt="xs" ta="center">
                            ⚠️ This payroll has been processed! Deleting it may affect employee ledger balances.
                        </Text>
                    </Stack>

                    <Button
                        onClick={handleDelete}
                        loading={loading}
                        disabled={loading}
                        variant="filled"
                        radius="md"
                        color="red"
                        leftSection={<Trash2 size={16} />}
                    >
                        Delete Payroll
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}