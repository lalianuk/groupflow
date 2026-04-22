import { Center, Stack, Title, Text } from "@mantine/core"

export default function AccessDenied() {
    return (
        <Center h="100vh">
            <Stack align="center" gap="xs">
                <Title order={2} c="dimmed">Limited Access</Title>
                <Text ta="center">
                    <Text c="dimmed">It looks like you can&apos;t view this page yet</Text>
                    <Text c="dimmed" size="sm">Please contact IT support if you think this is a mistake</Text>
                </Text>
            </Stack>
        </Center>
    )
}