import { Group, Text, Table, ActionIcon } from '@mantine/core'
import { ChevronDown, ChevronRight } from 'lucide-react'
import classes from '@/styles/table.module.css'
import { useState } from 'react'

export type ChartWithRelations = {
    id: string
    code: string
    name: string
    amount?: number
    totalWithChildren?: number
    transactions?: Array<{
        id: string
        date: Date
        description: string
        amount: number
        source: 'invoice' | 'ledger' | 'statement' | 'inventory'
        project_id?: string
        company_id?: string
    }>
    parent_id?: string | null
    children?: ChartWithRelations[]
    description?: string | null
    category?: string
}

interface ChartTableRowProps {
    account: ChartWithRelations
    level?: number
    renderAdditionalColumns?: (account: ChartWithRelations, isChild?: boolean) => React.ReactNode
    onClick?: (account: ChartWithRelations) => void
    className?: string
    expandedRows?: Set<string>
    onToggleExpand?: (accountId: string) => void
}

export function ChartTableRow({
    account,
    level = 0,
    renderAdditionalColumns,
    onClick,
    className,
    expandedRows,
    onToggleExpand
}: ChartTableRowProps) {
    const [localExpandedRows, setLocalExpandedRows] = useState(new Set<string>())

    const activeExpandedRows = expandedRows || localExpandedRows
    const activeToggleExpand = onToggleExpand || ((id: string) => {
        const newExpanded = new Set(localExpandedRows)
        if (newExpanded.has(id)) {
            newExpanded.delete(id)
        } else {
            newExpanded.add(id)
        }
        setLocalExpandedRows(newExpanded)
    })

    const hasChildren = account.children && account.children.length > 0
    const isExpanded = activeExpandedRows.has(account.id)
    const isChild = level > 0

    const handleCellClick = () => {
        if (hasChildren) {
            activeToggleExpand(account.id)
        } else if (onClick) {
            onClick(account)
        }
    }

    return (
        <>
            <Table.Tr
                style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}
                className={className}
            >
                <Table.Td
                    p='xs'
                    style={{
                        position: 'relative',
                        cursor: hasChildren || onClick ? 'pointer' : 'default'
                    }}
                    onClick={handleCellClick}
                    className={hasChildren || onClick ? classes.row : undefined}
                >
                    {Array.from({ length: level }, (_, i) => (
                        <div
                            key={i}
                            style={{
                                position: 'absolute',
                                left: `${8 + i * 16 + 8}px`,
                                top: 0,
                                bottom: 0,
                                width: '1px',
                                backgroundColor: 'var(--mantine-color-gray-3)',
                                zIndex: 1
                            }}
                        />
                    ))}

                    <Group gap="md" style={{ marginLeft: `${8 + level * 16}px` }}>
                        {hasChildren && (
                            <ActionIcon
                                variant="subtle"
                                size="xs"
                                style={{ minWidth: 16, minHeight: 16, pointerEvents: 'none' }}
                            >
                                {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                            </ActionIcon>
                        )}
                        {!hasChildren && level === 0 && (
                            <div style={{ width: 16, height: 16 }} />
                        )}
                        <Text size="sm" ff='monospace' c='dimmed'>
                            {account.code}
                        </Text>
                        <Text size="sm" fw={level === 0 ? 500 : 400}>
                            {account.name}
                        </Text>
                        {account.description && (
                            <Text size="xs" c="dimmed">
                                {account.description}
                            </Text>
                        )}
                    </Group>
                </Table.Td>
                {renderAdditionalColumns && renderAdditionalColumns(account, isChild)}
            </Table.Tr>

            {hasChildren && isExpanded && account.children?.map((child) => (
                <ChartTableRow
                    key={child.id}
                    account={child}
                    level={level + 1}
                    renderAdditionalColumns={renderAdditionalColumns}
                    onClick={onClick}
                    className={className}
                    expandedRows={activeExpandedRows}
                    onToggleExpand={activeToggleExpand}
                />
            ))}
        </>
    )
}

interface ChartTableSectionProps {
    title: string
    accounts: ChartWithRelations[]
    renderAdditionalColumns?: (account: ChartWithRelations, isChild?: boolean) => React.ReactNode
    onClick?: (account: ChartWithRelations) => void
    renderSectionFooter?: () => React.ReactNode
    className?: string
    expandedRows?: Set<string>
    onToggleExpand?: (accountId: string) => void
}

export function ChartTableSection({
    title,
    accounts,
    renderAdditionalColumns,
    onClick,
    renderSectionFooter,
    className,
    expandedRows,
    onToggleExpand
}: ChartTableSectionProps) {
    return (
        <>
            <Table.Tr style={{
                backgroundColor: 'var(--mantine-color-gray-0)'
            }}>
                <Table.Td
                    colSpan={renderAdditionalColumns ? 100 : 1}
                    p='xs'
                    style={{
                        borderBottom: '1px solid var(--mantine-color-gray-2)',
                        textAlign: 'left',
                    }}
                >
                    <Text size='sm' fw={500} c='dimmed' >
                        {title}
                    </Text>
                </Table.Td>
            </Table.Tr>

            {accounts.map((account) => (
                <ChartTableRow
                    key={account.id}
                    account={account}
                    level={0}
                    renderAdditionalColumns={renderAdditionalColumns}
                    onClick={onClick}
                    className={className}
                    expandedRows={expandedRows}
                    onToggleExpand={onToggleExpand}
                />
            ))}

            {renderSectionFooter && renderSectionFooter()}
        </>
    )
}