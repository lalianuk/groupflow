import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Button, Stack, Text, Box, Group } from '@mantine/core'
import {
    AlertTriangle, Trash2, User, Briefcase, Building
} from 'lucide-react'
import { dataStore } from '@/redux/dataSlice'
import { deleteEmployee } from '@/lib/IO'
import { employeeStruct } from '@/lib/interface'

interface Props {
    employee: employeeStruct
    close: () => void
}

export default function DeleteEmployee({ employee, close }: Props) {
    const dispatch = useDispatch()
    const [loading, setLoading] = useState(false)

    const handleDelete = async () => {
        try {
            setLoading(true)
            dispatch(dataStore.employeesLoading())
            await deleteEmployee(employee.id)
            dispatch(dataStore.refreshData())
            close()
            dispatch(dataStore.employeesLoaded())
        } catch (error) {
            console.error('Error deleting employee:', error)
        } finally {
            setLoading(false)
            dispatch(dataStore.employeesLoaded())
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Employee</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <User size={16} className="text-muted-foreground" />
                        <Text>Name: {employee.first_name} {employee.last_name}</Text>
                    </Group>

                    <Group gap="xs">
                        <Briefcase size={16} className="text-muted-foreground" />
                        <Text>Position: {employee.position}</Text>
                    </Group>

                    <Group gap="xs">
                        <Building size={16} className="text-muted-foreground" />
                        <Text>Department: {employee.department || 'N/A'}</Text>
                    </Group>

                    <Group gap="xs">
                        <User size={16} className="text-muted-foreground" />
                        <Text>Status: {employee.is_active ? 'Active' : 'Inactive'}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" ta="center" maw={400}>
                        This action cannot be undone. Deleting this employee will permanently remove all personal information, employment history, payroll entries, and related transactions.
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
                        Delete Employee
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}