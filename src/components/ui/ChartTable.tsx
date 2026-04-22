import { Table, Paper, Text } from '@mantine/core'
import { ChartTableRow, ChartTableSection } from './ChartTableRow'

type ChartWithRelations = {
    id: string
    code: string
    name: string
    amount?: number
    totalWithChildren?: number
    transactions?: any[]
    parent_id?: string | null
    children?: ChartWithRelations[]
    description?: string | null
    category?: string
}

interface ChartTableProps {
    children: React.ReactNode
    headerColumns?: React.ReactNode[]
    title?: string
    stickyHeader?: boolean
}

export function ChartTable({
    children,
    headerColumns,
    title,
    stickyHeader = false
}: ChartTableProps) {
    return (
        <Paper withBorder radius="md" w='100%' style={{ overflow: 'hidden' }}>
            <Table
                stickyHeader={stickyHeader}
                style={{
                    borderCollapse: 'collapse',
                    width: '100%'
                }}
            >
                {headerColumns && (
                    <Table.Thead>
                        <Table.Tr style={{ backgroundColor: 'var(--mantine-color-gray-1)' }}>
                            <Table.Th
                                style={{
                                    width: '300px',
                                    padding: '12px',
                                    borderBottom: '2px solid var(--mantine-color-gray-3)',
                                    fontWeight: 700
                                }}
                            >
                                <Text size="md" fw={700} c="dark">
                                    {title || 'Accounts'}
                                </Text>
                            </Table.Th>
                            {headerColumns}
                        </Table.Tr>
                    </Table.Thead>
                )}
                <Table.Tbody>
                    {children}
                </Table.Tbody>
            </Table>
        </Paper>
    )
}

interface ChartTableActionsProps {
    account: ChartWithRelations
    renderActions?: (account: ChartWithRelations) => React.ReactNode
}

export function ChartTableActions({ account, renderActions }: ChartTableActionsProps) {
    if (!renderActions) return null

    return (
        <Table.Td
            p='xs'
            style={{
                textAlign: 'right',
                width: '120px'
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {renderActions(account)}
        </Table.Td>
    )
}

export { ChartTableRow, ChartTableSection }
export type { ChartWithRelations }