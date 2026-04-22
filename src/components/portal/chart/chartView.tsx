import { useMemo } from "react"
import { ChartOfAccounts } from "@prisma/client"
import { useDrawer } from "../shell/drawerStack"
import { hasEditAccess } from "@/lib/auth/authorization"
import { Box, Text, Group, Stack, Button, Badge } from "@mantine/core"
import ChartFormWithFooter from "./chartForm"
import {
    BarChart3, Building2, Tag, FileText, Edit, ArrowUp, ArrowDown
} from 'lucide-react'

const plCategories = ['revenue', 'expense']

interface Props {
    account?: ChartOfAccounts & { children?: ChartOfAccounts[], parent?: ChartOfAccounts }
    accountId?: string
}

export default function ChartView({ account: initialAccount }: Props) {
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const canEdit = useMemo(() => hasEditAccess('chart'), [])
    const account = initialAccount!

    const categoryInfo = useMemo(() => getCategoryInfo(account.category), [account.category])

    const viewAccount = (targetAccount: ChartOfAccounts) => {
        pushDrawer({
            content: <ChartView account={targetAccount} />,
            footer: null
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <BarChart3 size={24} className="text-muted-foreground" />
                        <Text size="xl" fw={700}>{account.code} - {account.name}</Text>
                    </Group>
                    <Group gap="xs">
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = ChartFormWithFooter({
                                        close: () => closeDrawer(stack.length),
                                        account: account
                                    })
                                    pushDrawer({content, footer})
                                }}
                                leftSection={<Edit size={16} />}
                            >
                                Edit
                            </Button>
                        )}
                    </Group>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <FileText size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Account Details</Text>
                    </Group>
                    <Badge
                        variant="filled"
                        color={categoryInfo.color}
                        radius="md"
                        size="lg"
                    >
                        {account.category.charAt(0).toUpperCase() + account.category.slice(1)}
                    </Badge>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Tag size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Account Code:</Text>
                        <Text size="sm" ff="monospace" fw={600}>{account.code}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Account Name:</Text>
                        <Text size="sm">{account.name}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <BarChart3 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Category:</Text>
                        <Badge variant="light" color={categoryInfo.color} radius="md">
                            {account.category.charAt(0).toUpperCase() + account.category.slice(1)}
                        </Badge>
                    </Group>
                    {account.description && (
                        <Group gap="xs" align="flex-start">
                            <FileText size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Description:</Text>
                            <Text size="sm" style={{ flex: 1 }}>{account.description}</Text>
                        </Group>
                    )}
                </Stack>
            </Box>

            {(account.parent || (account.children && account.children.length > 0)) && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <Building2 size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Account Hierarchy</Text>
                    </Group>

                    <Stack gap="md">
                        {account.parent && (
                            <Box>
                                <Group gap="xs" mb="xs">
                                    <ArrowUp size={16} className="text-muted-foreground" />
                                    <Text size="sm" fw={500}>Parent Account:</Text>
                                </Group>
                                <Button
                                    variant="light"
                                    size="sm"
                                    radius="md"
                                    onClick={() => viewAccount(account.parent!)}
                                    style={{ justifyContent: 'flex-start' }}
                                >
                                    {account.parent.code} - {account.parent.name}
                                </Button>
                            </Box>
                        )}

                        {account.children && account.children.length > 0 && (
                            <Box>
                                <Group gap="xs" mb="xs">
                                    <ArrowDown size={16} className="text-muted-foreground" />
                                    <Text size="sm" fw={500}>Child Accounts:</Text>
                                </Group>
                                <Stack gap="xs">
                                    {account.children.map((child) => (
                                        <Button
                                            key={child.id}
                                            variant="light"
                                            size="sm"
                                            radius="md"
                                            onClick={() => viewAccount(child)}
                                            style={{ justifyContent: 'flex-start' }}
                                        >
                                            {child.code} - {child.name}
                                        </Button>
                                    ))}
                                </Stack>
                            </Box>
                        )}
                    </Stack>
                </Box>
            )}

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <BarChart3 size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Statement Classification</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Statement Type:</Text>
                        <Badge
                            variant="outline"
                            color={plCategories.includes(account.category) ? 'green' : 'blue'}
                            radius="md"
                        >
                            {plCategories.includes(account.category) ? 'Profit & Loss' : 'Balance Sheet'}
                        </Badge>
                    </Group>
                    <Group gap="xs" align="flex-start">
                        <Text size="sm" fw={500} w={120}>Description:</Text>
                        <Text size="sm" c="dimmed" style={{ flex: 1 }}>
                            {categoryInfo.description}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Normal Balance:</Text>
                        <Badge
                            variant="light"
                            color={
                                account.category === 'asset' || account.category === 'expense' ? 'blue' : 'orange'
                            }
                            radius="md"
                        >
                            {account.category === 'asset' || account.category === 'expense' ? 'Debit' : 'Credit'}
                        </Badge>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <FileText size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Usage Guidelines</Text>
                </Group>
                <Stack gap="sm">
                    {account.category === 'asset' && (
                        <Text size="sm" c="dimmed">
                            • Use for recording company resources and property<br/>
                            • Increases with debits, decreases with credits<br/>
                            • Examples: Cash, Equipment, Inventory, Accounts Receivable
                        </Text>
                    )}
                    {account.category === 'liability' && (
                        <Text size="sm" c="dimmed">
                            • Use for recording company debts and obligations<br/>
                            • Increases with credits, decreases with debits<br/>
                            • Examples: Accounts Payable, Loans, Accrued Expenses
                        </Text>
                    )}
                    {account.category === 'equity' && (
                        <Text size="sm" c="dimmed">
                            • Use for recording owner&apos;s investment and retained earnings<br/>
                            • Increases with credits, decreases with debits<br/>
                            • Examples: Share Capital, Retained Earnings, Dividends
                        </Text>
                    )}
                    {account.category === 'revenue' && (
                        <Text size="sm" c="dimmed">
                            • Use for recording income from business activities<br/>
                            • Increases with credits, decreases with debits<br/>
                            • Examples: Sales Revenue, Service Income, Interest Income
                        </Text>
                    )}
                    {account.category === 'expense' && (
                        <Text size="sm" c="dimmed">
                            • Use for recording costs of doing business<br/>
                            • Increases with debits, decreases with credits<br/>
                            • Examples: Rent, Utilities, Salaries, Office Supplies
                        </Text>
                    )}
                </Stack>
            </Box>
        </Stack>
    )
}

const getCategoryInfo = (category: string) => {
    switch (category) {
        case 'asset':
            return { color: 'blue', description: 'Resources owned by the company' }
        case 'liability':
            return { color: 'orange', description: 'Debts owed by the company' }
        case 'equity':
            return { color: 'purple', description: 'Owner\'s equity in the company' }
        case 'revenue':
            return { color: 'green', description: 'Income generated from business operations' }
        case 'expense':
            return { color: 'red', description: 'Costs incurred in business operations' }
        default:
            return { color: 'gray', description: 'Miscellaneous account' }
    }
}