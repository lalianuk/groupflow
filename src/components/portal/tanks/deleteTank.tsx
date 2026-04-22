import { tankStruct } from "@/lib/interface"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { useState } from "react"
import { AlertTriangle, Trash2, Database, Hash, MapPin, Building2 } from 'lucide-react'
import { useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { deleteTank } from "@/lib/IO"

interface Props {
    tank?: tankStruct
    close: () => void
}

export default function DeleteTank({tank: initialTank, close }: Props) {

    const dispatch = useDispatch()

    const [loading, setLoading] = useState(false)

    if (!initialTank) return null

    const handleDelete = async () => {
        try {
            setLoading(true)
            await deleteTank(initialTank.id!)
            dispatch(dataStore.refreshData())
            close()
        } catch (error) {
            console.error('Error deleting tank:', error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Tank</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <Hash size={16} className="text-muted-foreground" />
                        <Text>Tank Number: {initialTank.number}</Text>
                    </Group>

                    <Group gap="xs">
                        <Database size={16} className="text-muted-foreground" />
                        <Text>Capacity: {initialTank.capacity_total.toLocaleString()} CBM</Text>
                    </Group>

                    <Group gap="xs">
                        <MapPin size={16} className="text-muted-foreground" />
                        <Text>Location: {initialTank.location}</Text>
                    </Group>

                    <Group gap="xs">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text>Type: {initialTank.type}</Text>
                    </Group>

                    <Group gap="xs">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text>Status: {initialTank.is_active ? 'Active' : 'Inactive'}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to delete this tank.
                    </Text>

                    <Button
                        onClick={handleDelete}
                        loading={loading}
                        disabled={loading}
                        variant="filled"
                        radius="md"
                        color="red"
                        leftSection={<Trash2 size={16} />}
                    >
                        Delete Tank
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}
