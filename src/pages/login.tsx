import { useForm } from "@mantine/form"
import {
    TextInput,
    PasswordInput,
    Button,
    Stack,
    Title,
    Container,
    Paper,
    Text,
    Group
} from "@mantine/core"
import { useState } from "react"
import { useRouter } from "next/router"
import { useDispatch } from "react-redux"
import { login } from "@/lib/IO"
import { setUser, clearError } from "@/redux/authSlice"
import { notifications } from '@mantine/notifications'
import { AlertCircle } from 'lucide-react'
import { BrandMark } from '@/components/portal/site-branding/BrandMark'
import { useSiteBranding } from '@/components/portal/site-branding/context'

interface LoginForm {
    email: string
    password: string
}

export default function LoginView() {
    const router = useRouter()
    const dispatch = useDispatch()
    const [isLoading, setIsLoading] = useState(false)
    const { branding } = useSiteBranding()

    const form = useForm<LoginForm>({
        initialValues: {
            email: '',
            password: ''
        },
        validate: {
            email: (value) => {
                if (!value) return 'Email is required'
                if (!/\S+@\S+\.\S+/.test(value)) return 'Invalid email format'
                return null
            },
            password: (value) => {
                if (!value) return 'Password is required'
                if (value.length < 6) return 'Password must be at least 6 characters'
                return null
            }
        }
    })

    async function handleSubmit(values: LoginForm) {
        setIsLoading(true)
        dispatch(clearError())
        form.clearErrors()

        const response = await login({
            email: values.email,
            password: values.password
        })

        setIsLoading(false)

        if (response.success && response.user) {
            dispatch(setUser(response.user))
            router.push('/dashboard')
        } else {
            const errorMessage = response.error || 'Login failed'

            notifications.show({
                title: 'Login Failed',
                message: errorMessage,
                color: 'red',
                icon: <AlertCircle size={16} />
            })

            if (errorMessage.toLowerCase().includes('email')) {
                form.setFieldError('email', errorMessage)
            } else if (errorMessage.toLowerCase().includes('password')) {
                form.setFieldError('password', errorMessage)
            } else if (errorMessage.toLowerCase().includes('invalid email or password')) {
                form.setFieldError('email', ' ')
                form.setFieldError('password', 'Invalid email or password')
            } else if (errorMessage.toLowerCase().includes('too many')) {
                form.setFieldError('email', 'Too many attempts. Please try again later.')
            } else {
                form.setFieldError('email', errorMessage)
            }
        }
    }

    return (
        <Container size={460} my={40}>
            <Stack gap="lg">
                <Paper
                    withBorder
                    radius="md"
                    p="lg"
                    style={{
                        background: `linear-gradient(130deg, ${branding.primaryColor}20 0%, ${branding.secondaryColor}18 100%)`
                    }}
                >
                    <Group gap="md" align="center">
                        <BrandMark branding={branding} size={52} radius={12} />
                        <Stack gap={0}>
                            <Title order={3}>{branding.appName}</Title>
                            <Text size="sm" c="dimmed">{branding.appDescription}</Text>
                        </Stack>
                    </Group>
                </Paper>

                <Paper withBorder shadow="md" p={30} radius="md">
                    <form onSubmit={form.onSubmit(handleSubmit)}>
                        <Stack gap="md">
                            <TextInput
                                label="Email"
                                placeholder="your@email.com"
                                required
                                {...form.getInputProps('email')}
                                disabled={isLoading}
                            />

                            <PasswordInput
                                label="Password"
                                placeholder="Your password"
                                required
                                {...form.getInputProps('password')}
                                disabled={isLoading}
                            />

                            <Button
                                type="submit"
                                fullWidth
                                loading={isLoading}
                                disabled={isLoading}
                                radius="md"
                            >
                                Sign in
                            </Button>
                        </Stack>
                    </form>
                </Paper>
            </Stack>
        </Container>
    )
}

export const getServerSideProps = () => {
    return { props: {} }
}
