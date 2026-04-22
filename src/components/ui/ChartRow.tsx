import { Group, Text, Table, Box } from '@mantine/core'
import { MenuComponent } from '@/components/ui/table'
import classes from '@/styles/table.module.css'

type BaseChart = {
    id: string
    code: string
    name: string
    description?: string | null
    children?: BaseChart[]
}

interface ChartRowProps {
    account: BaseChart
    level?: number
    isLastInCategory?: boolean
    isLastCategory?: boolean
    onClick?: (account: BaseChart) => void
    renderActions?: (account: BaseChart) => React.ReactNode
    renderAdditionalColumns?: (account: BaseChart) => React.ReactNode
    isTableRow?: boolean
}

export function ChartRow({
    account,
    level = 0,
    isLastInCategory,
    isLastCategory,
    onClick,
    renderActions,
    renderAdditionalColumns,
    isTableRow = false
}: ChartRowProps) {
    const indentSize = level * 24
    const isLastRow = isLastInCategory && isLastCategory && (!account.children || account.children.length === 0)

    const handleClick = () => {
        if (onClick) {
            onClick(account)
        }
    }

    const AccountContent = (
        <>
            {level > 0 && !isTableRow && (
                <>
                    {Array.from({ length: level }, (_, i) => (
                        <Box
                            key={i}
                            style={{
                                position: 'absolute',
                                left: `${(i + 1) * 32 - 16}px`,
                                top: 0,
                                bottom: 0,
                                width: '1px',
                                backgroundColor: 'var(--mantine-color-gray-3)',
                            }}
                        />
                    ))}
                </>
            )}

            <Group justify="space-between" align="center" style={{ width: '100%' }}>
                <Group gap="md" style={{ flex: 1, paddingLeft: isTableRow ? 0 : level * 32 }}>
                    <Text size='sm' fw={600} ff="monospace" c='dimmed' style={{ minWidth: '80px' }}>
                        {account.code}
                    </Text>
                    <Text size='sm' fw={level === 0 ? 500 : 400} style={{ flex: 1 }}>
                        {account.name}
                    </Text>
                    {account.description && (
                        <Text size='xs' c="dimmed" style={{ minWidth: '120px' }}>
                            {account.description}
                        </Text>
                    )}
                </Group>
                {renderAdditionalColumns && renderAdditionalColumns(account)}
                {renderActions && renderActions(account)}
            </Group>
        </>
    )

    if (isTableRow) {
        return (
            <>
                <Table.Tr
                    style={{
                        borderBottom: '1px solid var(--mantine-color-gray-2)',
                        cursor: onClick ? 'pointer' : 'default'
                    }}
                    onClick={handleClick}
                    className={onClick ? classes.row : undefined}
                >
                    <Table.Td p='xs' style={{ paddingLeft: `${12 + indentSize}px` }}>
                        <Group gap="md">
                            <Text size="sm" ff='monospace' c='dimmed'>
                                {account.code}
                            </Text>
                            <Text size="sm" fw={level === 0 ? 500 : 400}>
                                {account.name}
                            </Text>
                        </Group>
                    </Table.Td>
                    {renderAdditionalColumns && renderAdditionalColumns(account)}
                </Table.Tr>

                {account.children && account.children.map((child) => (
                    <ChartRow
                        key={child.id}
                        account={child}
                        level={level + 1}
                        onClick={onClick}
                        renderAdditionalColumns={renderAdditionalColumns}
                        renderActions={renderActions}
                        isTableRow={true}
                    />
                ))}
            </>
        )
    }

    return (
        <>
            <Box
                p="sm"
                onClick={handleClick}
                className={onClick ? classes.row : undefined}
                style={{
                    paddingLeft: `${16 + indentSize}px`,
                    borderBottom: isLastRow ? 'none' : '1px solid var(--mantine-color-gray-2)',
                    borderBottomLeftRadius: isLastRow ? 'var(--mantine-radius-md)' : 0,
                    borderBottomRightRadius: isLastRow ? 'var(--mantine-radius-md)' : 0,
                    position: 'relative',
                    cursor: onClick ? 'pointer' : 'default'
                }}
            >
                {AccountContent}
            </Box>

            {account.children && account.children.map((child, index) => (
                <ChartRow
                    key={child.id}
                    account={child}
                    level={level + 1}
                    onClick={onClick}
                    renderActions={renderActions}
                    renderAdditionalColumns={renderAdditionalColumns}
                    isLastInCategory={index === account.children!.length - 1 && isLastInCategory}
                    isLastCategory={isLastCategory}
                    isTableRow={false}
                />
            ))}
        </>
    )
}

interface ChartMenuActionsProps {
    account: { id: string }
    canEdit: boolean
    edit: (id: string) => void
    remove: (id: string) => void
}

export function ChartMenuActions({ account, canEdit, edit, remove }: ChartMenuActionsProps) {
    return (
        <MenuComponent
            id={account.id || ''}
            edit={edit}
            remove={remove}
            canEdit={canEdit}
            onClick={(e) => e.stopPropagation()}
        />
    )
}