import { ChartOfAccounts } from "@prisma/client"
import { useForm } from "@mantine/form"
import { BarChart3, PlusCircle, Edit, Save, Tag, FileText } from "lucide-react"
import { insertChartAccount, updateChartAccount } from "@/lib/IO"
import {
    Text, Group, Stack, Button, Box, TextInput, Select
} from "@mantine/core"
import { useDispatch, useSelector } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { RootState } from "@/redux/store"
import { useMemo } from "react"

interface Props {
    account?: ChartOfAccounts & { children?: ChartOfAccounts[], parent?: ChartOfAccounts }
    close: () => void
}

function ChartForm({ account, close }: Props) {

    const dispatch = useDispatch()
    const chartAccounts = useSelector((state: RootState) => state.data.chart.data)

    const availableParents = useMemo(() => {
        if (!chartAccounts) return []

        return chartAccounts
            .filter((acc: ChartOfAccounts) => {
                if (account && acc.id === account.id) return false
                if (account && account.children) {
                    const childIds = account.children.map(child => child.id)
                    if (childIds.includes(acc.id)) return false
                }
                const wouldCreateDepth = calculateNestingDepth(acc.id, chartAccounts) + 1
                if (wouldCreateDepth >= 3) return false
                return true
            })
            .map((acc: ChartOfAccounts) => ({
                value: acc.id,
                label: `${acc.code} - ${acc.name}`
            }))
    }, [chartAccounts, account])

    const form = useForm({
        initialValues: {
            code: account?.code || '',
            name: account?.name || '',
            category: account?.category || '',
            description: account?.description || '',
            parent_id: account?.parent_id || ''
        },
        validate: {
            code: (value: string) => {
                if (!value) return 'Code is required'
                const numericValue = parseInt(value)
                if (isNaN(numericValue) || numericValue.toString() !== value) {
                    return 'Code must be a valid number'
                }
                if (numericValue < 1000 || numericValue > 10000) {
                    return 'Code must be between 1000 and 10000'
                }
                if (chartAccounts) {
                    const existingAccount = chartAccounts.find((acc: ChartOfAccounts) =>
                        acc.code === value && acc.id !== account?.id
                    )
                    if (existingAccount) {
                        return 'This code is already in use'
                    }
                }

                return null
            },
            name: (value: string) => {
                if (!value) return 'Name is required'
                if (chartAccounts) {
                    const existingAccount = chartAccounts.find((acc: ChartOfAccounts) =>
                        acc.name.toLowerCase().trim() === value.toLowerCase().trim() && acc.id !== account?.id
                    )
                    if (existingAccount) {
                        return 'This name is already in use'
                    }
                }

                return null
            },
            category: (value: string) => (!value ? 'Category is required' : null),
            parent_id: (value: string) => {
                if (value) {
                    const depth = calculateNestingDepth(value, chartAccounts)
                    if (depth >= 3) {
                        return 'Cannot create more than 3 levels of account hierarchy'
                    }
                }
                return null
            }
        }
    })

    const handleSubmit = async (values: typeof form.values) => {
        dispatch(dataStore.chartLoading())
        const submitData = {
            ...values,
            parent_id: values.parent_id || null
        }

        if (account) {
            await updateChartAccount({ ...account, ...submitData })
        } else {
            await insertChartAccount(submitData as any)
        }
        dispatch(dataStore.chartLoaded())
        dispatch(dataStore.refreshData())
        close()
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    {account ? (
                        <Edit size={24} className="text-muted-foreground" />
                    ) : (
                        <PlusCircle size={24} className="text-muted-foreground" />
                    )}
                    <Text size="xl" fw={700}>
                        {account ? 'Edit Account' : 'New Account'}
                    </Text>
                </Group>
            </Box>

            <form id="chart-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <BarChart3 size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Account Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Account Code"
                                placeholder="e.g., 1000"
                                radius="md"
                                description="Must be a number between 1000 and 10000"
                                leftSection={<Tag size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('code')}
                            />

                            <TextInput
                                label="Account Name"
                                placeholder="e.g., Cash"
                                radius="md"
                                leftSection={<FileText size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('name')}
                            />

                            <Select
                                label="Category"
                                placeholder="Select category"
                                radius="md"
                                leftSection={<BarChart3 size={16} className="text-muted-foreground" />}
                                data={[
                                    { value: 'asset', label: 'Asset' },
                                    { value: 'liability', label: 'Liability' },
                                    { value: 'equity', label: 'Equity' },
                                    { value: 'revenue', label: 'Revenue' },
                                    { value: 'expense', label: 'Expense' }
                                ]}
                                allowDeselect={false}
                                {...form.getInputProps('category')}
                            />

                            <TextInput
                                label="Description"
                                placeholder="e.g., Cash in bank"
                                radius="md"
                                leftSection={<FileText size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('description')}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <BarChart3 size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Account Hierarchy</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Parent Account"
                                placeholder="Select parent account (optional)"
                                radius="md"
                                data={availableParents}
                                clearable
                                searchable
                                description="Maximum 3 levels of hierarchy allowed"
                                {...form.getInputProps('parent_id')}
                            />
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

const calculateNestingDepth = (parentId: string, chartAccounts: ChartOfAccounts[]): number => {
    if (!parentId || !chartAccounts) return 0

    let depth = 1
    let currentParentId = parentId

    while (currentParentId && depth < 10) {
        const parent = chartAccounts.find((acc: ChartOfAccounts) => acc.id === currentParentId)
        if (!parent?.parent_id) break
        currentParentId = parent.parent_id
        depth++
    }
    return depth
}

function SubmitButton({ account }: Props) {
    const chartLoading = useSelector((state: RootState) => state.data.chart.loading)
    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="chart-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={chartLoading}
                disabled={chartLoading}
            >
                {account ? 'Update Account' : 'Create Account'}
            </Button>
        </Group>
    )
}

export default function ChartFormWithFooter({ account, close }: Props) {
    return {
        content: <ChartForm
            account={account}
            close={close}
        />,
        footer: <SubmitButton account={account} close={close} />
    }
}