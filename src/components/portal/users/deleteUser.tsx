import { useState } from 'react'
import { User } from '@prisma/client'
import { Stack, Text, Group, Button, Box } from '@mantine/core'
import { AlertTriangle, Trash, X } from 'lucide-react'
import { deleteUser } from '@/lib/IO'

interface Props {
    user: User
    refresh: () => void
    close: () => void
}

export default function DeleteUser({ user, refresh, close }: Props) {
    const [isDeleting, setIsDeleting] = useState(false)

    const handleDelete = async () => {
        setIsDeleting(true)
        try {
            const result = await deleteUser(user.id)
            if (result.success) {
                refresh()
                close()
            }
        } catch (error) {
            console.error('Error deleting user:', error)
        } finally {
            setIsDeleting(false)
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700} c="red">Delete User</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-red-3)' }}
            >
                <Stack gap="md">
                    <Text size="sm">
                        Are you sure you want to delete the user <strong>{user.display_name}</strong> ({user.email})?
                    </Text>
                    <Text size="sm" c="red">
                        This action cannot be undone. The user will lose access to the system immediately.
                    </Text>
                </Stack>
            </Box>

            <Group justify="flex-end" gap="md">
                <Button
                    variant="outline"
                    color="gray"
                    radius="md"
                    leftSection={<X size={16} />}
                    onClick={close}
                    disabled={isDeleting}
                >
                    Cancel
                </Button>
                <Button
                    variant="filled"
                    color="red"
                    radius="md"
                    leftSection={<Trash size={16} />}
                    onClick={handleDelete}
                    loading={isDeleting}
                >
                    Delete User
                </Button>
            </Group>
        </Stack>
    )
}