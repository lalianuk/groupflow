import { useState } from 'react'
import { ChartOfAccounts } from '@prisma/client'
import { IconSearch } from '@tabler/icons-react'
import { ChartMenuActions } from '@/components/ui/ChartRow'
import { useAccountHierarchy } from '@/hooks/useAccountHierarchy'
import { ChartWithRelations } from '@/components/ui/ChartTableRow'
import {
    Group, Text, TextInput, rem, Stack, Select, Button
} from '@mantine/core'
import {
    ChartTable, ChartTableSection, ChartTableActions
} from '@/components/ui/ChartTable'


interface Props {
    data: ChartWithRelations[]
    canEdit: boolean
    view: (account: ChartOfAccounts) => void
    edit: (id: string) => void
    remove: (id: string) => void
    add: () => void
}

export default function ChartTableView(props: Props) {
    const [search, setSearch] = useState('')
    const [categoryFilter, setCategoryFilter] = useState<string>('all')

    const { organizedByStatement, hasResults } = useAccountHierarchy(
        props.data,
        search,
        categoryFilter
    )

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(event.currentTarget.value)
    }

    const handleCategoryFilterChange = (value: string | null) => {
        setCategoryFilter(value || 'all')
    }

    if (!props.data || props.data.length === 0) {
        return (
            <Stack p='xl' maw={1200} mx='auto'>
                <Text ta='center'>No accounts found</Text>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Account
                </Button>
            </Stack>
        )
    }

    if (!hasResults) {
        return (
            <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
                <Group justify='space-between'>
                    <Group gap="md">
                        <TextInput
                            placeholder="Search by any field"
                            leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                            value={search}
                            onChange={handleSearchChange}
                            radius='md'
                            label='Search'
                        />
                        <Select
                            label="Filter by Type"
                            placeholder="All accounts"
                            data={[
                                { value: 'all', label: 'All Accounts' },
                                { value: 'pl', label: 'P&L Accounts' },
                                { value: 'bs', label: 'Balance Sheet' },
                                { value: 'revenue', label: 'Revenue' },
                                { value: 'expense', label: 'Expenses' },
                                { value: 'asset', label: 'Assets' },
                                { value: 'liability', label: 'Liabilities' },
                                { value: 'equity', label: 'Equity' }
                            ]}
                            value={categoryFilter}
                            onChange={handleCategoryFilterChange}
                            radius='md'
                            clearable
                        />
                    </Group>
                    <Button variant="outline" color='indigo'
                        onClick={() => props.add()}
                        radius='md'
                        disabled={!props.canEdit}
                    >
                        Add Account
                    </Button>
                </Group>
                <Text ta='center' c='dimmed' mt='xl'>No accounts match your search criteria</Text>
            </Stack>
        )
    }

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
            <Group justify='space-between'>
                <Group gap="md">
                    <TextInput
                        placeholder="Search by any field"
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        value={search}
                        onChange={handleSearchChange}
                        radius='md'
                        label='Search'
                    />
                    <Select
                        label="Filter by Type"
                        placeholder="All accounts"
                        data={[
                            { value: 'all', label: 'All Accounts' },
                            { value: 'pl', label: 'P&L Accounts' },
                            { value: 'bs', label: 'Balance Sheet' },
                            { value: 'revenue', label: 'Revenue' },
                            { value: 'expense', label: 'Expenses' },
                            { value: 'asset', label: 'Assets' },
                            { value: 'liability', label: 'Liabilities' },
                            { value: 'equity', label: 'Equity' }
                        ]}
                        value={categoryFilter}
                        onChange={handleCategoryFilterChange}
                        radius='md'
                        clearable
                    />
                </Group>
                <Button variant="outline" color='indigo'
                    onClick={() => props.add()}
                    radius='md'
                    disabled={!props.canEdit}
                >
                    Add Account
                </Button>
            </Group>

            <ChartTable>
                {organizedByStatement && organizedByStatement.profitLoss.length > 0 && (
                    <>
                        {organizedByStatement.profitLoss.map((category) => (
                            <ChartTableSection
                                key={category.name}
                                title={category.name}
                                accounts={category.accounts}
                                onClick={(account) => props.view(account as ChartOfAccounts)}
                                renderAdditionalColumns={(account) => (
                                    <ChartTableActions
                                        account={account}
                                        renderActions={(acc) => (
                                            <ChartMenuActions
                                                account={acc as ChartOfAccounts}
                                                canEdit={props.canEdit}
                                                edit={props.edit}
                                                remove={props.remove}
                                            />
                                        )}
                                    />
                                )}
                            />
                        ))}
                    </>
                )}
                {organizedByStatement && organizedByStatement.balanceSheet.length > 0 && (
                    <>
                        {organizedByStatement.balanceSheet.map((category) => (
                            <ChartTableSection
                                key={category.name}
                                title={category.name}
                                accounts={category.accounts}
                                onClick={(account) => props.view(account as ChartOfAccounts)}
                                renderAdditionalColumns={(account) => (
                                    <ChartTableActions
                                        account={account}
                                        renderActions={(acc) => (
                                            <ChartMenuActions
                                                account={acc as ChartOfAccounts}
                                                canEdit={props.canEdit}
                                                edit={props.edit}
                                                remove={props.remove}
                                            />
                                        )}
                                    />
                                )}
                            />
                        ))}
                    </>
                )}
            </ChartTable>
        </Stack>
    )
}

