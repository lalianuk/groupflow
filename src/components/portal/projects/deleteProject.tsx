import { projectStruct } from "@/lib/interface"
import { deleteProject } from "@/lib/IO"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { useState } from "react"
import { AlertTriangle, Trash2 } from 'lucide-react'
import { useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"

interface Props {
    project: projectStruct
    close: () => void
}

export default function DeleteProject({ project, close }: Props) {

    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Project</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center" py="md">
                    <Text size="lg" fw={500} ta="center">
                        Are you sure you want to delete this project?
                    </Text>
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This will permanently delete project <strong>{project.number}</strong>.
                        This action cannot be undone.
                    </Text>

                    <Button
                        onClick={() => {
                            setLoading(true)
                            deleteProject(project.id!).then(() => {
                                setLoading(false)
                                dispatch(dataStore.refreshData())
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
                        Delete Project
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}