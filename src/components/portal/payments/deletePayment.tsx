import { useState } from "react"
import { useDispatch } from "react-redux"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import {
    AlertTriangle, Trash2, Calendar, Receipt, DollarSign, Building2
} from 'lucide-react'
import { dataStore } from "@/redux/dataSlice"
import { deletePayment } from "@/lib/IO"
import { paymentStruct, currencyTypes } from "@/lib/interface"
import { currencyFormatter } from "@/lib/utils"


interface Props {
    payment: paymentStruct
    close: () => void
}

export default function DeletePayment({ payment, close }: Props) {

    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    const handleDelete = async () => {
        try {
            setLoading(true)
            await deletePayment(payment.id)
            dispatch(dataStore.refreshData())
            close()
        } catch (error) {
            console.error('Error deleting payment:', error)
        } finally {
            setLoading(false)
        }
    }

    //Should never happen, but just in case
    if (payment && payment.is_assigned) return

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Payment</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text>Amount: {currencyFormatter(currencyTypes.AED).format(Math.abs(payment.amount))}</Text>
                    </Group>

                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text>Date: {new Date(payment.date).toISOString().split('T')[0]}</Text>
                    </Group>

                    <Group gap="xs">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text>Source: {payment.source}</Text>
                    </Group>

                    {payment.invoiceNumber && (
                        <Group gap="xs">
                            <Receipt size={16} className="text-muted-foreground" />
                            <Text>Invoice: {payment.invoiceNumber}</Text>
                        </Group>
                    )}
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to delete this payment.
                    </Text>

                    <Button
                        onClick={handleDelete}
                        loading={loading}
                        disabled={loading}
                        variant="filled"
                        radius="md"
                        color="red"
                        leftSection={<Trash2 size={16} />}
                    >
                        Delete Payment
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}