import { useState, useEffect, useRef } from "react"
import { useForm } from "@mantine/form"
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from "@/redux/dataSlice"
import { Button, Group, Stack, Box, Text, Select } from "@mantine/core"
import { FileText, Wallet, ArrowLeft, Save, ArrowLeftRight, Building, Users } from 'lucide-react'
import { Statement, Ledger } from "@prisma/client"
import { bankAccountStruct, ledgerStruct, currencyTypes, AccountType } from "@/lib/interface"
import { currencyFormatter } from "@/lib/utils"
import { insertTransaction, getAccountList } from "@/lib/IO"

interface TransferTransactionProps {
    transaction: bankAccountStruct | ledgerStruct
    account: string
    type: AccountType
    currency: currencyTypes
    close: () => void
    refresh: () => void
}

function TransferTransaction({ transaction, account, type, currency, close, refresh }: TransferTransactionProps) {
    const dispatch = useDispatch()
    const accountsMetadata = useSelector((state: RootState) => state.data.accountsMetadata)
    const accounts = useSelector((state: RootState) => state.data.accounts)

    const [targetAccountType, setTargetAccountType] = useState<AccountType>('statements')

    const fetchingRef = useRef({
        statements: false,
        ledgers: false,
        emp_ledgers: false
    })

    const form = useForm({
        initialValues: {
            transfer_account: ''
        },
        validate: {
            transfer_account: (value: string) => (!value ? 'Transfer account is required' : null)
        }
    })

    useEffect(() => {
        const fetchAccountsIfNeeded = async () => {
            const accountTypes = ['statements', 'ledgers', 'emp_ledgers'] as const

            for (const accountType of accountTypes) {
                if (!accountsMetadata[accountType].didFetch && !fetchingRef.current[accountType]) {
                    fetchingRef.current[accountType] = true
                    try {
                        const data = await getAccountList(accountType)
                        dispatch(dataStore.setAccountNames({ accounts: data, type: accountType }))
                    } finally {
                        fetchingRef.current[accountType] = false
                    }
                }
            }
        }

        fetchAccountsIfNeeded()
    }, [accountsMetadata, dispatch])

    useEffect(() => {
        form.setFieldValue('transfer_account', '')
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetAccountType])

    const getAccountsByType = (accountType: AccountType) => {
        return Object.entries(accounts)
            .filter(([accountId, accountData]) => {
                return accountData.type === accountType && !(accountData.type === type && accountId === account)
            })
            .map(([accountId, accountData]) => ({
                value: accountId,
                label: accountData.display_name
            }))
    }

    const getAccountName = () => {
        const sourceAccount = Object.entries(accounts).find(([accountId, accountData]) =>
            accountData.type === type && accountId === account
        )
        return sourceAccount ? sourceAccount[1].display_name : 'Unknown Account'
    }

    const handleSubmit = (values: typeof form.values) => {
        dispatch(dataStore.markOptimisticUpdate())
        close()

        const targetAmount = targetAccountType === 'emp_ledgers'
            ? transaction.amount  // Same sign - both negative when paying employees
            : -transaction.amount // Opposite sign - normal transfer

        const targetTransaction: Statement | Ledger = {
            date: new Date(transaction.date),
            amount: targetAmount,
            description: `Transfer from ${getAccountName()}: ${transaction.description}`,
            account_id: values.transfer_account,
            project_id: transaction.project_id,
            id: '',            // handled backend
            chart_id: transaction.chart_id,
            payment_allocations: transaction.payment_allocations,
        }

        insertTransaction(
            targetAccountType,
            targetTransaction,
            values.transfer_account
        ).then(() => {
            refresh()
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <ArrowLeftRight size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>Transfer Transaction</Text>
                </Group>
            </Box>

            <form id="transfer-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Original Transaction</Text>
                        </Group>

                        <Stack gap="md">
                            <Group>
                                <Text fw={500}>Date:</Text>
                                <Text>{new Date(transaction.date).toISOString().split('T')[0]}</Text>
                            </Group>

                            <Group>
                                <Text fw={500}>Amount:</Text>
                                <Text>{currencyFormatter(currency).format(transaction.amount)}</Text>
                            </Group>

                            <Group>
                                <Text fw={500}>Description:</Text>
                                <Text>{transaction.description}</Text>
                            </Group>

                            <Group>
                                <Text fw={500}>From Account:</Text>
                                <Text>{getAccountName()}</Text>
                            </Group>
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <ArrowLeftRight size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Target Account Type</Text>
                        </Group>

                        <Group justify="center" gap="xs" grow>
                            <Button
                                onClick={() => setTargetAccountType('statements')}
                                color={targetAccountType === 'statements' ? 'green' : 'gray'}
                                variant={targetAccountType === 'statements' ? 'outline' : 'subtle'}
                                radius="md"
                                leftSection={<Building size={16} />}
                            >
                                Bank
                            </Button>
                            <Button
                                onClick={() => setTargetAccountType('ledgers')}
                                color={targetAccountType === 'ledgers' ? 'green' : 'gray'}
                                variant={targetAccountType === 'ledgers' ? 'outline' : 'subtle'}
                                radius="md"
                                leftSection={<FileText size={16} />}
                            >
                                Ledger
                            </Button>
                            <Button
                                onClick={() => setTargetAccountType('emp_ledgers')}
                                color={targetAccountType === 'emp_ledgers' ? 'green' : 'gray'}
                                variant={targetAccountType === 'emp_ledgers' ? 'outline' : 'subtle'}
                                radius="md"
                                leftSection={<Users size={16} />}
                            >
                                Individual
                            </Button>
                        </Group>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Wallet size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Transfer Details</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Transfer To"
                                placeholder="Select account to transfer to"
                                data={getAccountsByType(targetAccountType)}
                                searchable
                                radius="md"
                                {...form.getInputProps('transfer_account')}
                            />

                            <Text size="sm" c="dimmed">
                                This will create a matching transaction with the description &quot;Transfer from {getAccountName()}: {transaction.description}&quot; in the selected account with the opposite amount.
                            </Text>
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export function TransferTransactionWithFooter(props: TransferTransactionProps) {
    return {
        content: <TransferTransaction {...props} />,
        footer: (
            <Group justify="flex-end" gap="sm">
                <Button
                    variant="outline"
                    color="red"
                    onClick={props.close}
                    radius="md"
                    leftSection={<ArrowLeft size={16} />}
                >
                    Cancel
                </Button>
                <Button
                    type="submit"
                    form="transfer-form"
                    variant="outline"
                    color="blue"
                    radius="md"
                    leftSection={<Save size={16} />}
                >
                    Create Transfer
                </Button>
            </Group>
        )
    }
}