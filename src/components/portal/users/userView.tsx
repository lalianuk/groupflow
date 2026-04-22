import {  useEffect, useRef, useMemo } from 'react'
import { User } from "@prisma/client"
import { useSelector, useDispatch } from 'react-redux'
import { RootState } from '@/redux/store'
import { useDrawer } from '../shell/drawerStack'
import { dataStore } from '@/redux/dataSlice'
import UserFormWithFooter from './userForm'
import PasswordChangeFormWithFooter from './passwordChangeForm'
import { hasAdminAccess } from '@/lib/auth/authorization'
import { getUserList } from '@/lib/IO'
import Loading from '@/components/ui/loading'
import { User2, Mail, Calendar, Shield } from 'lucide-react'
import { Box, Stack, Group, Text, Button, Badge } from "@mantine/core"

export default function UserView({ userId }: { userId: string }) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const isAdmin = useMemo(() => hasAdminAccess(), [])

    const fetchingRef = useRef({
        users: false,
    })

    const users = useSelector((state: RootState) => state.data.users)
    const user = useMemo(() => users.data.find(u => u.id === userId), [users.data, userId])

    useEffect(() => {
        if (!users.didFetch && !fetchingRef.current.users) {
            fetchingRef.current.users = true
            getUserList().then((data) => {
                dispatch(dataStore.setUsers(data))
                fetchingRef.current.users = false
            })
        }
    }, [users.didFetch, fetchingRef, dispatch])

    const handleEdit = () => {
        const { content, footer } = UserFormWithFooter({
            userId,
            user,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const handleChangePassword = () => {
        const { content, footer } = PasswordChangeFormWithFooter({
            userId,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    if (!users.didFetch || Object.values(fetchingRef.current).some(v => v)) {
        return <Loading />
    }

    if (!user) return null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <User2 size={24} className="text-muted-foreground" />
                        <Text size="xl" fw={700}>{user.display_name}</Text>
                    </Group>
                    {isAdmin && (
                        <Group gap="xs">
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={handleChangePassword}
                            >
                                Change Password
                            </Button>
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={handleEdit}
                            >
                                Edit
                            </Button>
                        </Group>
                    )}
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{border: '1px solid var(--mantine-color-gray-2)'}}
            >
                <Group gap="xs" mb="md">
                    <User2 size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>User Information</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Mail size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Email:</Text>
                        <Text size="sm">{user.email}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <User2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Display Name:</Text>
                        <Text size="sm">{user.display_name}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Shield size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Role:</Text>
                        <Badge
                            variant={user.is_admin ? 'filled' : 'outline'}
                            color={user.is_admin ? 'blue' : 'gray'}
                            size="sm"
                        >
                            {user.is_admin ? 'Admin' : 'User'}
                        </Badge>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Last Sign In:</Text>
                        <Text size="sm">{new Date(user.last_sign_in_at).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Last Updated:</Text>
                        <Text size="sm">{new Date(user.updated_at).toISOString().split('T')[0]}</Text>
                    </Group>
                </Stack>
            </Box>
        </Stack>
    )
}