import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import { AlertCircle, Check, ArrowLeft, FileText } from 'lucide-react'
import { Ledger, Statement } from "@prisma/client"
import { insertTransaction, updateTransaction } from "@/lib/IO"
import { useDrawer } from "../shell/drawerStack"
import { currencyFormatter } from "@/lib/utils"
import { bankAccountStruct, ledgerStruct, currencyTypes, TransferData, AccountType } from "@/lib/interface"
import { dataStore } from "@/redux/dataSlice"

interface Props {
    data: Statement & { _isTransfer?: boolean, _transferData?: TransferData }
    account: string
    refresh: () => Promise<void>
    back: () => void
    type: AccountType
    currency: currencyTypes
    originalTransaction?: bankAccountStruct | ledgerStruct
}

function TransactionConfirm({data, account, refresh, originalTransaction, type, currency}: Props) {

    const dispatch = useDispatch()

    const { closeDrawer, stack } = useDrawer()
    const balanceStore = useSelector((state: RootState) => state.balance)
    const accounts = useSelector((state: RootState) => state.data.accounts)

    const getAccountName = (accountType: AccountType, accountId: string) => {
        const accountEntry = Object.entries(accounts).find(([id, accountData]) =>
            accountData.type === accountType && id === accountId
        )
        return accountEntry ? accountEntry[1].display_name : 'Unknown Account'
    }

    const newBalance = () => {
        const balance = balanceStore[currency][account]
        const originalAmount = originalTransaction?.amount || 0
        return balance - originalAmount + data.amount
    }

    const handleSubmit = async () => {

        dispatch(dataStore.markOptimisticUpdate())
        for (let i = stack.length; i > 0; i--) {
            setTimeout(() => {
                closeDrawer(i-1)
            }, 200)
        }

        if (data._isTransfer && data._transferData) {
            const transferData = data._transferData
            const sourceAccountName = getAccountName(transferData.sourceType, transferData.sourceAccount)
            const targetAccountName = getAccountName(transferData.targetType, transferData.targetAccount)

            const sourceTransaction: Statement | Ledger = {
                date: data.date,
                amount: -Math.abs(data.amount),
                description: `Transfer to ${targetAccountName}: ${data.description}`,
                account_id: transferData.sourceAccount,
                project_id: data.project_id,
                id: '',
                chart_id: data.chart_id,
                payment_allocations: data.payment_allocations,
            }

            // For employee accounts, use same sign to reduce payable (what we owe them)
            // For bank/ledger accounts, flip sign for normal asset transfer
            const targetAmount = transferData.targetType === 'emp_ledgers'
                ? -Math.abs(data.amount)  // Same sign as source - both negative when paying employees
                : Math.abs(data.amount)   // Opposite sign - normal transfer

            const targetTransaction: Statement | Ledger = {
                date: data.date,
                amount: targetAmount,
                description: `Transfer from ${sourceAccountName}: ${data.description}`,
                account_id: transferData.targetAccount,
                project_id: data.project_id,
                chart_id: data.chart_id,
                payment_allocations: data.payment_allocations,
                id: ''
            }
            await Promise.all([
                insertTransaction(transferData.sourceType, sourceTransaction, transferData.sourceAccount),
                insertTransaction(transferData.targetType, targetTransaction, transferData.targetAccount)
            ])
        } else {
            let toWrite: Statement | Ledger = {
                date: data.date,
                amount: data.amount,
                description: data.description,
                account_id: account,
                project_id: data.project_id,
                id: data.id,
                chart_id: data.chart_id,
                payment_allocations: data.payment_allocations,
            }

            if (originalTransaction) {
                await updateTransaction(type, toWrite, account)
            } else {
                await insertTransaction(type, toWrite, account)
            }
        }
        await refresh()
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertCircle size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {data._isTransfer ? 'Confirm Transfer' : 'Confirm Transaction'}
                    </Text>
                </Group>
            </Box>

            <form id="confirm-transaction-form" onSubmit={(e) => {
                e.preventDefault()
                handleSubmit()
            }}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>
                                {data._isTransfer ? 'Transfer Details' : 'Transaction Details'}
                            </Text>
                        </Group>

                        <Stack gap="md">
                            <Group>
                                <Text fw={500}>Date:</Text>
                                <Text>{new Date(data.date).toISOString().split('T')[0]}</Text>
                            </Group>

                            <Group>
                                <Text fw={500}>Amount:</Text>
                                <Text>{currencyFormatter(currency).format(Math.abs(data.amount))}</Text>
                            </Group>

                            <Group>
                                <Text fw={500}>Description:</Text>
                                <Text>{data.description}</Text>
                            </Group>

                            {data._isTransfer && data._transferData && (
                                <>
                                    <Group>
                                        <Text fw={500}>From:</Text>
                                        <Text>{getAccountName(data._transferData.sourceType, data._transferData.sourceAccount)}</Text>
                                    </Group>
                                    <Group>
                                        <Text fw={500}>To:</Text>
                                        <Text>{getAccountName(data._transferData.targetType, data._transferData.targetAccount)}</Text>
                                    </Group>
                                </>
                            )}

                            {!data._isTransfer && (
                                <Box mt="md" style={{ borderTop: '1px solid var(--mantine-color-gray-2)', paddingTop: '1rem' }}>
                                    <Group>
                                        <Text fw={600}>Balance after transaction:</Text>
                                        <Text fw={600}>{currencyFormatter(currency).format(newBalance())}</Text>
                                    </Group>
                                </Box>
                            )}
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export default function TransactionConfirmWithFooter(props: Props) {
    return {
        content: <TransactionConfirm {...props} />,
        footer: (
            <Group justify="flex-end" gap="sm">
                <Button
                    variant="outline"
                    color="red"
                    onClick={props.back}
                    radius="md"
                    leftSection={<ArrowLeft size={16} />}
                >
                    Back
                </Button>
                <Button
                    type="submit"
                    form="confirm-transaction-form"
                    variant="outline"
                    color="green"
                    radius="md"
                    leftSection={<Check size={16} />}
                >
                    {props.data._isTransfer ? 'Confirm Transfer' : 'Confirm'}
                </Button>
            </Group>
        )
    }
}