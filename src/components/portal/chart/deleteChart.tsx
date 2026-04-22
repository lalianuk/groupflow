import { ChartOfAccounts } from "@prisma/client"
import { Button, Stack, Text, Box, Group, Alert } from "@mantine/core"
import { AlertTriangle, Trash2, BarChart3, Tag, Users } from 'lucide-react'
import { deleteChartAccount } from "@/lib/IO"
import { useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { useState } from "react"

interface Props {
    account: ChartOfAccounts & { children?: ChartOfAccounts[] }
    close: () => void
}

export default function DeleteChart({ account, close }: Props) {

    const dispatch = useDispatch()

    const [isDeleting, setIsDeleting] = useState(false)
    const hasChildren = account.children && account.children.length > 0

    const handleDelete = () => {
        if (hasChildren) return

        setIsDeleting(true)
        deleteChartAccount(account.id).then(() => {
            dispatch(dataStore.refreshData())
            close()
            setIsDeleting(false)
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Account</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <BarChart3 size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Account Details</Text>
                </Group>

                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Tag size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Account Code:</Text>
                        <Text size="sm" ff="monospace" fw={600}>{account.code}</Text>
                    </Group>

                    <Group gap="xs" align="center">
                        <BarChart3 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Account Name:</Text>
                        <Text size="sm">{account.name}</Text>
                    </Group>

                    <Group gap="xs" align="center">
                        <Text size="sm" fw={500} w={120}>Category:</Text>
                        <Text size="sm" tt="capitalize">{account.category}</Text>
                    </Group>

                    {account.description && (
                        <Group gap="xs" align="flex-start">
                            <Text size="sm" fw={500} w={120}>Description:</Text>
                            <Text size="sm" style={{ flex: 1 }}>{account.description}</Text>
                        </Group>
                    )}

                    {hasChildren && (
                        <Group gap="xs" align="center">
                            <Users size={16} className="text-orange-500" />
                            <Text size="sm" fw={500} w={120}>Child Accounts:</Text>
                            <Text size="sm" c="orange">
                                {account.children!.length}
                            </Text>
                        </Group>
                    )}
                </Stack>
            </Box>

            {hasChildren && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Alert variant="light" color="orange" title="Cannot Delete Account">
                        <Stack gap="sm">
                            <Text size="sm">
                                This account has {account.children!.length} child account{account.children!.length > 1 ? 's' : ''} and cannot be deleted.
                            </Text>
                            <Text size="sm" fw={500}>Child accounts:</Text>
                            <Stack gap="xs">
                                {account.children!.map((child) => (
                                    <Text key={child.id} size="sm" c="dimmed">
                                        • {child.code} - {child.name}
                                    </Text>
                                ))}
                            </Stack>
                            <Text size="sm" c="orange">
                                Please delete or reassign all child accounts before deleting this account.
                            </Text>
                        </Stack>
                    </Alert>
                </Box>
            )}

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center" py="md">
                    {!hasChildren ? (
                        <>
                            <Text size="lg" fw={500} ta="center">
                                Are you sure you want to delete this account?
                            </Text>
                            <Text size="sm" c="dimmed" ta="center" maw={400}>
                                This will permanently delete <strong>{account.code} - {account.name}</strong> and all associated data.
                                This action cannot be undone.
                            </Text>
                            <Text size="sm" c="red" ta="center" maw={400}>
                                ⚠️ Make sure this account is not being used in any transactions before deleting.
                            </Text>

                            <Button
                                onClick={handleDelete}
                                variant="filled"
                                radius="md"
                                color="red"
                                leftSection={<Trash2 size={16} />}
                                loading={isDeleting}
                                disabled={isDeleting}
                                mt="md"
                            >
                                Delete Account
                            </Button>
                        </>
                    ) : (
                        <Button
                            onClick={close}
                            variant="filled"
                            radius="md"
                            color="gray"
                        >
                            Close
                        </Button>
                    )}
                </Stack>
            </Box>
        </Stack>
    )
}