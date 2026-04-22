import { deleteTransaction } from "@/lib/IO"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { useState } from "react"
import { AlertTriangle, Trash2, Calendar, Wallet, FileText } from 'lucide-react'
import { notifications } from '@mantine/notifications'
import { useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import { bankAccountStruct, ledgerStruct, currencyTypes, AccountType } from "@/lib/interface"
import { currencyFormatter } from "@/lib/utils"

interface Props {
    id: string
    account: string
    close: () => void
    refresh: () => void
    transaction: bankAccountStruct | ledgerStruct,
    type: AccountType,
    currency: currencyTypes
}

export default function DeleteTransaction({
    id, account, close, refresh, transaction, type, currency
}: Props) {
    const [loading, setLoading] = useState(false)
    const balanceStore = useSelector((state: RootState) => state.balance)

    const newBalance = () => {
        const balance = balanceStore[currency][account]
        return balance - transaction.amount
    }

    const handleDelete = async () => {
        try {
            setLoading(true)
            await deleteTransaction(type, account, id)
            refresh()
            close()
        } catch (error) {
            notifications.show({
                title: 'Error',
                message: error instanceof Error ? error.message : 'Failed to delete transaction',
                color: 'red'
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Transaction</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text>Date: {new Date(transaction.date).toISOString().split('T')[0]}</Text>
                    </Group>

                    <Group gap="xs">
                        <Wallet size={16} className="text-muted-foreground" />
                        <Text>Amount: {currencyFormatter(currency).format(transaction.amount)}</Text>
                    </Group>

                    <Group gap="xs">
                        <FileText size={16} className="text-muted-foreground" />
                        <Text>Description: {transaction.description}</Text>
                    </Group>

                    <Text fw={500}>
                        Balance after deletion: {currencyFormatter(currency).format(newBalance())}
                    </Text>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to delete this transaction.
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
                        Delete Transaction
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}