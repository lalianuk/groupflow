import { useState } from "react"
import { KeyRound, Save } from 'lucide-react'
import { Button, Group, Stack, Box, Text, PasswordInput } from "@mantine/core"
import { useForm } from "@mantine/form"
import { changeUserPassword } from "@/lib/IO"

interface props {
    userId: string
    refresh: () => void
    close: () => void
}

function PasswordChangeForm({ userId, refresh, close }: props) {

    const form = useForm({
        initialValues: {
            password: '',
            confirmPassword: ''
        },
        validate: {
            password: (value: string) => (!value ? 'Password is required' :
                value.length < 6 ? 'Password must be at least 6 characters' : null),
                        confirmPassword: (value: string, values: any) =>
                value !== values.password ? 'Passwords do not match' : null
        }
    })

    const handleSubmit = (values: typeof form.values) => {
        changeUserPassword(userId, values.password).then(result => {
            if (result.success) {
                refresh()
                close()
                form.reset()
            }
        })
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <KeyRound size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>Change Password</Text>
                </Group>
            </Box>

            <form id="password-change-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <KeyRound size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>New Password</Text>
                        </Group>

                        <Stack gap="md">
                            <PasswordInput
                                label="New Password"
                                placeholder="Enter new password"
                                radius="md"
                                {...form.getInputProps('password')}
                            />

                            <PasswordInput
                                label="Confirm Password"
                                placeholder="Confirm new password"
                                radius="md"
                                {...form.getInputProps('confirmPassword')}
                            />
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export default function PasswordChangeFormWithFooter(props: props) {
    return {
        content: <PasswordChangeForm {...props} />,
        footer: (
            <Group justify="flex-end">
                <Button
                    type="submit"
                    form="password-change-form"
                    variant="outline"
                    color="indigo"
                    radius="md"
                    leftSection={<Save size={16} />}
                >
                    Change Password
                </Button>
            </Group>
        )
    }
}