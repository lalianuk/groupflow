import { contactStruct } from "@/lib/interface"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { useState } from "react"
import { AlertTriangle, Trash2 } from 'lucide-react'
import { deleteContact } from "@/lib/IO"

interface Props {
    contact: contactStruct
    refresh: () => void
    close: () => void
}

export default function DeleteContact({ contact, refresh, close }: Props) {

    const [loading, setLoading] = useState(false)

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Contact</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center" py="md">
                    <Text size="lg" fw={500} ta="center">
                        Are you sure you want to delete this contact?
                    </Text>
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This will permanently delete <strong>{contact.name}</strong> and all associated data.
                        This action cannot be undone.
                    </Text>

                    <Button
                        onClick={() => {
                            setLoading(true)
                            deleteContact(contact.id).then(() => {
                                setLoading(false)
                                refresh()
                                close()
                            })
                        }}
                        loading={loading}
                        disabled={loading}
                        variant="filled"
                        radius="md"
                        color="red"
                        leftSection={<Trash2 size={16} />}
                        mt="md"
                    >
                        Delete Contact
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}