import { DateInput } from "@mantine/dates"
import { useEffect, useRef, useState } from "react"
import TransactionConfirmWithFooter from "./transactionConfirm"
import { bankAccountStruct, ledgerStruct, TransferData } from "@/lib/interface"
import { useForm } from "@mantine/form"
import { useDrawer } from "../shell/drawerStack"
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from "@/redux/dataSlice"
import { Statement } from "@prisma/client"
import { AccountType, currencyTypes } from "@/lib/interface"
import { getProjectList, getAccountList } from "@/lib/IO"
import { Button, Group, NumberInput, Stack, Box, Text, Textarea, Select } from "@mantine/core"
import {
    PlusCircle, Wallet, CalendarDays, FileText, Save, ArrowLeftRight, Building, Users, CreditCard
} from 'lucide-react'

interface props {
    transaction?: bankAccountStruct | ledgerStruct
    account: string
    type: AccountType
    currency: currencyTypes
    refresh: () => Promise<void>
}

type TransactionType = 'spend' | 'receive' | 'transfer'

function TransactionForm({ transaction, account, refresh, type, currency }: props) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        projects: false,
        statements: false,
        ledgers: false,
        emp_ledgers: false
    })

    const [transactionType, setTransactionType] = useState<TransactionType>(
        transaction ? (transaction.amount > 0 ? 'receive' : 'spend') : 'spend'
    )

    const [targetAccountType, setTargetAccountType] = useState<AccountType>('statements')

    const projects = useSelector((state: RootState) => state.data.projects)
    const accounts = useSelector((state: RootState) => state.data.accounts)
    const accountsMetadata = useSelector((state: RootState) => state.data.accountsMetadata)

    const form = useForm({
        initialValues: {
            date: transaction ? new Date(transaction.date) : new Date(),
            amount: transaction ? Math.abs(transaction.amount) : 0,
            description: transaction?.description || '',
            project_id: transaction?.project_id || undefined,
            target_account: '',
            chart_id: transaction?.chart_id || null,
            payment_allocations: transaction?.payment_allocations || null,
        },
        validate: {
            date: (value: Date) => (!value ? 'Date is required' : null),
            amount: (value: number) => (!value ? 'Amount is required' : value <= 0 ? 'Amount must be greater than 0' : null),
            description: (value: string) => (!value ? 'Description is required' : null),
            target_account: (value: string) => (transactionType === 'transfer' && !value ? 'Target account is required' : null)
        }
    })

    useEffect(() => {
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
    }, [projects.didFetch, dispatch])

    useEffect(() => {
        if (transactionType === 'transfer') {
            const fetchAccountsIfNeeded = async () => {
                const accountTypes = ['statements', 'ledgers', 'emp_ledgers'] as const

                for (const accountType of accountTypes) {
                    if (!accountsMetadata[accountType].didFetch && !fetchingRef.current[accountType]) {
                        fetchingRef.current[accountType] = true
                        const data = await getAccountList(accountType)
                        dispatch(dataStore.setAccountNames({ accounts: data, type: accountType }))
                        fetchingRef.current[accountType] = false
                    }
                }
            }

            fetchAccountsIfNeeded()
        }
    }, [transactionType, accountsMetadata, dispatch])

    useEffect(() => {
        form.setFieldValue('target_account', '')
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetAccountType]) // form is intentionally omitted - it's stable from useForm hook

    const getAccountsByType = (accountType: AccountType, excludeAccount?: string) => {
        return Object.entries(accounts)
            .filter(([accountId, accountData]) => {
                return accountData.type === accountType && accountId !== excludeAccount
            })
            .map(([accountId, accountData]) => ({
                value: accountId,
                label: accountData.display_name
            }))
    }

    const back = () => {
        pushDrawer(TransactionFormWithFooter({
            account, refresh,
            transaction: transaction,
            type,
            currency
        }))
        closeDrawer(stack.length - 1)
    }

    const handleConfirm = (data: Statement & { _isTransfer?: boolean, _transferData?: TransferData }) => {
        pushDrawer(TransactionConfirmWithFooter({
            data,
            account,
            refresh,
            back,
            originalTransaction: transaction,
            type,
            currency
        }))
        closeDrawer(stack.length - 1)
    }

    const handleSubmit = (values: typeof form.values) => {
        if (transactionType === 'transfer') {
            const transferData: TransferData = {
                sourceType: type,
                sourceAccount: account,
                targetType: targetAccountType,
                targetAccount: values.target_account,
            }

            handleConfirm({
                date: values.date,
                amount: values.amount,
                description: values.description,
                project_id: values.project_id || null,
                account_id: account,
                id: transaction?.id || '',
                _isTransfer: true,
                _transferData: transferData,
                chart_id: null,
                payment_allocations: null,
            })
        } else {
            const signedAmount = transactionType === 'receive' ? values.amount : -values.amount
            handleConfirm({
                date: values.date,
                amount: signedAmount,
                description: values.description,
                project_id: values.project_id || null,
                account_id: account,
                id: transaction?.id || '',
                chart_id: null,
                payment_allocations: null,
            })
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    {transaction ? (
                        <FileText size={24} className="text-muted-foreground" />
                    ) : (
                        <PlusCircle size={24} className="text-muted-foreground" />
                    )}
                    <Text size="xl" fw={700}>
                        {transaction ? 'Edit Transaction' : 'New Transaction'}
                    </Text>
                </Group>
            </Box>

            <form id="transaction-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Wallet size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Transaction Type</Text>
                        </Group>

                        <Group justify="center" gap="xs" grow>
                            <Button
                                onClick={() => setTransactionType('spend')}
                                color={transactionType === 'spend' ? 'green' : 'gray'}
                                variant={transactionType === 'spend' ? 'outline' : 'subtle'}
                                radius="md"
                            >
                                Spend
                            </Button>
                            <Button
                                onClick={() => setTransactionType('receive')}
                                color={transactionType === 'receive' ? 'red' : 'gray'}
                                variant={transactionType === 'receive' ? 'outline' : 'subtle'}
                                radius="md"
                            >
                                Receive
                            </Button>
                            {!transaction && (
                                <Button
                                    onClick={() => setTransactionType('transfer')}
                                    color={transactionType === 'transfer' ? 'blue' : 'gray'}
                                    variant={transactionType === 'transfer' ? 'outline' : 'subtle'}
                                    radius="md"
                                    leftSection={<ArrowLeftRight size={16} />}
                                >
                                    Transfer
                                </Button>
                            )}
                        </Group>
                    </Box>

                    {transactionType === 'transfer' && !transaction && (
                        <>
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
                                    <CreditCard size={18} className="text-muted-foreground" />
                                    <Text size="lg" fw={600}>Transfer Account</Text>
                                </Group>

                                <Stack gap="md">
                                    <Select
                                        label="To Account"
                                        placeholder="Select destination account"
                                        data={getAccountsByType(targetAccountType, type === targetAccountType ? account : undefined)}
                                        searchable
                                        radius="md"
                                        {...form.getInputProps('target_account')}
                                    />
                                </Stack>
                            </Box>
                        </>
                    )}

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <CalendarDays size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>
                                {transactionType === 'transfer' ? 'Transfer Details' : 'Transaction Details'}
                            </Text>
                        </Group>

                        <Stack gap="md">
                            <DateInput
                                label="Date"
                                placeholder="Select date"
                                radius="md"
                                leftSection={<CalendarDays size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('date')}
                            />

                            <NumberInput
                                label="Amount"
                                placeholder="Enter amount"
                                min={0}
                                radius="md"
                                thousandSeparator=","
                                {...form.getInputProps('amount')}
                            />

                            <Textarea
                                label="Description"
                                placeholder="Enter description"
                                radius="md"
                                {...form.getInputProps('description')}
                            />

                            <Select
                                label="Project (Optional)"
                                placeholder="Select project"
                                data={projects.data.map(project => ({
                                    value: project.id!,
                                    label: project.name
                                }))}
                                searchable
                                clearable
                                radius="md"
                                {...form.getInputProps('project_id')}
                            />
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export default function TransactionFormWithFooter(props: props) {
    const { transaction } = props

    return {
        content: <TransactionForm {...props} />,
        footer: (
            <Group justify="flex-end">
                <Button
                    type="submit"
                    form="transaction-form"
                    variant="outline"
                    color="indigo"
                    radius="md"
                    leftSection={<Save size={16} />}
                >
                    {transaction ? 'Update Transaction' : 'Continue'}
                </Button>
            </Group>
        )
    }
}