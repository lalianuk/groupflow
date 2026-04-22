import { User } from "@prisma/client"
import { useForm } from "@mantine/form"
import { useEffect, useRef, useState } from "react"
import { useSelector, useDispatch } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { ACCESS_LEVELS } from "@/lib/interface"
import APP_SECTIONS from "@/lib/app_sections.json"
import { insertUser, updateUser, getUserList, getFullAccountList, getFullProjectCompanies } from "@/lib/IO"
import {
    User2, Mail, Shield, Save, UserPlus, Settings, ChevronDown, ChevronRight
} from 'lucide-react'
import {
    Box, Button, Group, Stack, TextInput, Text, Switch,
    Collapse, Checkbox, Paper, PasswordInput, Divider
} from "@mantine/core"

interface Props {
    user?: User
    userId?: string
    close: () => void
    refresh: () => void
}

function hasMinimumAccess(currentLevel: string, requiredLevel: string): boolean {
    const levels = { 'none': 0, 'view': 1, 'edit': 2 }
    return levels[currentLevel as keyof typeof levels] >= levels[requiredLevel as keyof typeof levels]
}

function getDefaultAccessLevel() {
    const defaultAccess: Record<string, string> = {}
    Object.keys(APP_SECTIONS).forEach(section => {
        defaultAccess[section] = 'none'
    })
    return defaultAccess
}

function UserForm({ userId, user: initialUser, refresh, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        users: false,
        accounts: false
    })

    const users = useSelector((state: RootState) => state.data.users)
    const user = users.data.find(u => u.id === userId) || initialUser

    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})
    const [bankAccounts, setBankAccounts] = useState<{id: string, display_name: string}[]>([])
    const [ledgerAccounts, setLedgerAccounts] = useState<{id: string, display_name: string}[]>([])
    const [empLedgerAccounts, setEmpLedgerAccounts] = useState<{id: string, display_name: string}[]>([])
    const [projectCompanies, setProjectCompanies] = useState<{id: string, display_name: string}[]>([])

    useEffect(() => {
        if (!users.didFetch && !fetchingRef.current.users) {
            fetchingRef.current.users = true
            getUserList().then((data) => {
                dispatch(dataStore.setUsers(data))
                fetchingRef.current.users = false
            })
        }
    }, [users.didFetch, fetchingRef, dispatch])

    useEffect(() => {
        if (!fetchingRef.current.accounts) {
            fetchingRef.current.accounts = true
            Promise.all([
                getFullAccountList('statements'),
                getFullAccountList('ledgers'),
                getFullAccountList('emp_ledgers'),
                getFullProjectCompanies()
            ]).then(([bankData, ledgerData, empLedgerData, projectCompanyData]) => {
                setBankAccounts(bankData.map(acc => ({ id: acc.id, display_name: acc.display_name || acc.id })))
                setLedgerAccounts(ledgerData.map(acc => ({ id: acc.id, display_name: acc.display_name || acc.id })))
                setEmpLedgerAccounts(empLedgerData.map(acc => ({ id: acc.id, display_name: acc.display_name || acc.id })))
                setProjectCompanies(projectCompanyData)
                fetchingRef.current.accounts = false
            }).catch(error => {
                console.error('Error fetching accounts:', error)
                fetchingRef.current.accounts = false
            })
        }
    }, [])

    const form = useForm({
        initialValues: {
            email: user?.email || '',
            display_name: user?.display_name || '',
            password: '',
            confirmPassword: '',
            is_admin: user?.is_admin || false,
            access_level: user?.access_level || getDefaultAccessLevel()
        },
                validate: {
            email: (value: string) => (!value ? 'Email is required' :
                !/^\S+@\S+$/.test(value) ? 'Invalid email format' : null),
            display_name: (value: string) => (!value ? 'Display name is required' : null),
            password: (value: string) => (!user && !value ? 'Password is required' :
                value && value.length < 6 ? 'Password must be at least 6 characters' : null),
            confirmPassword: (value: string, values: any) =>
                values.password && value !== values.password ? 'Passwords do not match' : null
        }
    })

    const toggleSection = (section: string) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }))
    }

    const getSubAreas = (section: string) => {
        switch (section) {
            case 'statements':
                return bankAccounts
            case 'ledgers':
                return ledgerAccounts
            case 'emp_ledgers':
                return empLedgerAccounts
            case 'projects':
                return projectCompanies
            default:
                return []
        }
    }

    const updateSectionAccess = (section: string, accessLevel: string) => {
        const currentAccess = form.values.access_level as any
        const newAccess = { ...currentAccess }
        newAccess[section] = accessLevel

        const dependencies = APP_SECTIONS[section as keyof typeof APP_SECTIONS]?.dependencies
        if (dependencies && accessLevel !== 'none') {
            Object.entries(dependencies).forEach(([dependentSection, requiredLevel]) => {
                const currentDependentAccess = newAccess[dependentSection]

                if (!currentDependentAccess ||
                    currentDependentAccess === 'none' ||
                    !hasMinimumAccess(currentDependentAccess, requiredLevel)) {
                    newAccess[dependentSection] = requiredLevel
                }
            })
        }

        form.setFieldValue('access_level', newAccess)
    }

    const updateSubAreaAccess = (section: string, subAreaId: string, accessLevel: string) => {
        const currentAccess = form.values.access_level as any
        const newAccess = { ...currentAccess }

        if (!newAccess[section] || typeof newAccess[section] === 'string') {
            newAccess[section] = Object.assign({}, {})
        } else {
            newAccess[section] = Object.assign({}, newAccess[section])
        }

        if (accessLevel === 'none') {
            delete newAccess[section][subAreaId]
            if (Object.keys(newAccess[section]).length === 0) {
                delete newAccess[section]
            }
        } else {
            newAccess[section][subAreaId] = accessLevel
        }

        form.setFieldValue('access_level', newAccess)
    }

    const getSectionAccess = (section: string) => {
        const access = (form.values.access_level as any)?.[section]
        if (!access) return 'none'
        if (typeof access === 'string') return access
        return 'custom'
    }

    const getSubAreaAccess = (section: string, subAreaId: string) => {
        const sectionAccess = (form.values.access_level as any)?.[section]
        if (!sectionAccess) return 'none'
        if (typeof sectionAccess === 'string') return sectionAccess
        return sectionAccess[subAreaId] || 'none'
    }

        const handleSubmit = async (values: typeof form.values) => {
        const completeAccessLevel = { ...getDefaultAccessLevel(), ...(values.access_level as Record<string, any>) }

        const userData = {
            email: values.email,
            display_name: values.display_name,
            is_admin: values.is_admin,
            access_level: completeAccessLevel
        }

        let result
        if (user?.id) {
            result = await updateUser({
                id: user.id,
                ...userData
            })
        } else {
            result = await insertUser({
                ...userData,
                password: values.password
            })
        }

        if (result.success) {
            refresh()
            close()
            form.reset()
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    {user ? <User2 size={24} className="text-muted-foreground" /> :
                        <UserPlus size={24} className="text-muted-foreground" />}
                    <Text size="xl" fw={700}>
                        {user ? "Edit User" : "New User"}
                    </Text>
                </Group>
            </Box>

            <form id="user-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <User2 size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>User Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Email"
                                placeholder="Enter email address"
                                leftSection={<Mail size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('email')}
                                radius="md"
                            />
                            <TextInput
                                label="Display Name"
                                placeholder="Enter display name"
                                leftSection={<User2 size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('display_name')}
                                radius="md"
                            />
                            {!user && (
                                <>
                                    <PasswordInput
                                        label="Password"
                                        placeholder="Enter password"
                                        radius="md"
                                        {...form.getInputProps('password')}
                                    />
                                    <PasswordInput
                                        label="Confirm Password"
                                        placeholder="Confirm password"
                                        radius="md"
                                        {...form.getInputProps('confirmPassword')}
                                    />
                                </>
                            )}
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Shield size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Administrative Access</Text>
                        </Group>

                        <Switch
                            label="Administrator"
                            description="Administrators have full access to all system features"
                            {...form.getInputProps('is_admin', { type: 'checkbox' })}
                        />
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Settings size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Access Permissions</Text>
                        </Group>

                        <Stack gap="md">
                            {Object.entries(APP_SECTIONS).map(([sectionKey, sectionInfo]) => {
                                const sectionAccess = getSectionAccess(sectionKey)
                                const hasSubAreas = sectionInfo.hasSubAreas
                                const subAreas = hasSubAreas ? getSubAreas(sectionKey) : []
                                const isExpanded = expandedSections[sectionKey]

                                return (
                                    <Paper key={sectionKey} p="md" withBorder radius="md">
                                        <Stack gap="xs">
                                            <Group justify="space-between" align="center">
                                                <Group gap="xs">
                                                    {hasSubAreas && subAreas.length > 0 && (
                                                        <Button
                                                            variant="subtle"
                                                            size="xs"
                                                            p={0}
                                                            onClick={() => toggleSection(sectionKey)}
                                                        >
                                                            {isExpanded ?
                                                                <ChevronDown size={16} /> :
                                                                <ChevronRight size={16} />
                                                            }
                                                        </Button>
                                                    )}
                                                    <Text fw={500} size="sm">{sectionInfo.name}</Text>
                                                </Group>
                                                <Group gap="xs">
                                                    {ACCESS_LEVELS.map(level => (
                                                        <Checkbox
                                                            key={level.value}
                                                            label={level.label}
                                                            checked={sectionAccess === level.value ||
                                                                (sectionAccess === 'custom' && level.value !== 'none')}
                                                            onChange={() => updateSectionAccess(sectionKey, level.value)}
                                                            disabled={sectionAccess === 'custom' && level.value !== 'none'}
                                                            size="xs"
                                                        />
                                                    ))}
                                                </Group>
                                            </Group>

                                            {hasSubAreas && subAreas.length > 0 && (
                                                <Collapse in={isExpanded}>
                                                    <Divider my="xs" />
                                                    <Stack gap="xs" pl="lg">
                                                        {subAreas.map(subArea => {
                                                            const subAreaAccess = getSubAreaAccess(sectionKey, subArea.id)
                                                            return (
                                                                <Group key={subArea.id} justify="space-between" align="center">
                                                                    <Text size="xs" c="dimmed">{subArea.display_name}</Text>
                                                                    <Group gap="xs">
                                                                        {ACCESS_LEVELS.map(level => (
                                                                            <Checkbox
                                                                                key={level.value}
                                                                                label={level.label}
                                                                                checked={subAreaAccess === level.value}
                                                                                onChange={() => updateSubAreaAccess(sectionKey, subArea.id, level.value)}
                                                                                size="xs"
                                                                            />
                                                                        ))}
                                                                    </Group>
                                                                </Group>
                                                            )
                                                        })}
                                                    </Stack>
                                                </Collapse>
                                            )}
                                        </Stack>
                                    </Paper>
                                )
                            })}
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export default function UserFormWithFooter(props: Props) {
    return {
        content: <UserForm {...props} />,
        footer: (
            <Group justify="flex-end">
                <Button
                    type="submit"
                    form="user-form"
                    variant="outline"
                    color="indigo"
                    radius="md"
                    leftSection={<Save size={16} />}
                >
                    {props.user ? 'Update User' : 'Create User'}
                </Button>
            </Group>
        )
    }
}