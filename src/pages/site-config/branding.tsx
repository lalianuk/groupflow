import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    ColorInput,
    Divider,
    FileInput,
    Group,
    Image,
    Paper,
    Stack,
    Text,
    TextInput,
    Title
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { AlertCircle, RotateCcw, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import AccessDenied from '@/components/ui/noAccess'
import Loading from '@/components/ui/loading'
import { hasAdminAccess } from '@/lib/auth/authorization'
import { BrandMark } from '@/components/portal/site-branding/BrandMark'
import { useSiteBranding } from '@/components/portal/site-branding/context'
import {
    BRANDING_ASSET_ACCEPT_ATTRIBUTE,
    DEFAULT_SITE_BRANDING,
    isAllowedBrandingAssetMimeType,
    MAX_BRANDING_ASSET_BYTES,
    SiteBranding
} from '@/lib/site-branding'
import {
    getSiteConfiguration,
    SiteConfigurationPayload,
    updateSiteConfiguration
} from '@/lib/siteBrandingClient'

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()

        reader.onload = () => {
            if (typeof reader.result !== 'string') {
                reject(new Error('Failed to encode file'))
                return
            }

            const encoded = reader.result.includes(',')
                ? reader.result.split(',')[1]
                : reader.result

            resolve(encoded)
        }

        reader.onerror = () => reject(new Error('Failed to read file'))
        reader.readAsDataURL(file)
    })
}

function validateBrandingFile(file: File): string | null {
    if (!isAllowedBrandingAssetMimeType(file.type)) {
        return 'Use PNG, JPEG, WebP, SVG, or ICO assets.'
    }

    if (file.size > MAX_BRANDING_ASSET_BYTES) {
        return 'Branding assets must be 1 MB or smaller.'
    }

    return null
}

export default function BrandingPage() {
    const { refresh } = useSiteBranding()
    const isAdmin = useMemo(() => hasAdminAccess(), [])

    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)

    const [savedBranding, setSavedBranding] = useState<SiteBranding>(DEFAULT_SITE_BRANDING)

    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [faviconFile, setFaviconFile] = useState<File | null>(null)

    const [clearLogo, setClearLogo] = useState(false)
    const [clearFavicon, setClearFavicon] = useState(false)

    const [logoPreview, setLogoPreview] = useState<string | null>(null)
    const [faviconPreview, setFaviconPreview] = useState<string | null>(null)

    const form = useForm({
        initialValues: {
            appName: DEFAULT_SITE_BRANDING.appName,
            appDescription: DEFAULT_SITE_BRANDING.appDescription,
            primaryColor: DEFAULT_SITE_BRANDING.primaryColor,
            secondaryColor: DEFAULT_SITE_BRANDING.secondaryColor
        },
        validate: {
            appName: (value: string) => value.trim().length >= 2 ? null : 'App name must be at least 2 characters',
            appDescription: (value: string) => value.trim().length >= 6 ? null : 'Description must be at least 6 characters',
            primaryColor: (value: string) => /^#[0-9a-fA-F]{6}$/.test(value) ? null : 'Use a valid hex color',
            secondaryColor: (value: string) => /^#[0-9a-fA-F]{6}$/.test(value) ? null : 'Use a valid hex color'
        }
    })

    useEffect(() => {
        if (!isAdmin) {
            setIsLoading(false)
            return
        }

        let active = true

        // Load once on entry. Depending on the full form object here causes a fetch loop.
        const loadConfiguration = async () => {
            setIsLoading(true)
            try {
                const config = await getSiteConfiguration()
                if (!active) return

                setSavedBranding(config)
                form.setValues({
                    appName: config.appName,
                    appDescription: config.appDescription,
                    primaryColor: config.primaryColor,
                    secondaryColor: config.secondaryColor
                })
            } catch (error) {
                if (!active) return

                notifications.show({
                    title: 'Error',
                    message: error instanceof Error ? error.message : 'Failed to load branding settings',
                    color: 'red'
                })
            } finally {
                if (active) {
                    setIsLoading(false)
                }
            }
        }

        loadConfiguration()

        return () => {
            active = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAdmin])

    useEffect(() => {
        if (!logoFile) {
            setLogoPreview(null)
            return
        }

        const objectUrl = URL.createObjectURL(logoFile)
        setLogoPreview(objectUrl)

        return () => URL.revokeObjectURL(objectUrl)
    }, [logoFile])

    useEffect(() => {
        if (!faviconFile) {
            setFaviconPreview(null)
            return
        }

        const objectUrl = URL.createObjectURL(faviconFile)
        setFaviconPreview(objectUrl)

        return () => URL.revokeObjectURL(objectUrl)
    }, [faviconFile])

    const currentLogo = logoPreview || (!clearLogo ? savedBranding.logoUrl : null)
    const currentFavicon = faviconPreview || (!clearFavicon ? savedBranding.faviconUrl : null)

    const previewBranding: SiteBranding = {
        appName: form.values.appName,
        appDescription: form.values.appDescription,
        primaryColor: form.values.primaryColor,
        secondaryColor: form.values.secondaryColor,
        hasLogo: Boolean(currentLogo),
        hasFavicon: Boolean(currentFavicon),
        logoUrl: currentLogo,
        faviconUrl: currentFavicon
    }

    const resetEdits = () => {
        form.setValues({
            appName: savedBranding.appName,
            appDescription: savedBranding.appDescription,
            primaryColor: savedBranding.primaryColor,
            secondaryColor: savedBranding.secondaryColor
        })
        setLogoFile(null)
        setFaviconFile(null)
        setClearLogo(false)
        setClearFavicon(false)
    }

    const handleSubmit = form.onSubmit(async (values) => {
        setIsSaving(true)

        try {
            const payload: SiteConfigurationPayload = {
                app_name: values.appName.trim(),
                app_description: values.appDescription.trim(),
                primary_color: values.primaryColor,
                secondary_color: values.secondaryColor
            }

            if (clearLogo) payload.clear_logo = true
            if (clearFavicon) payload.clear_favicon = true

            if (logoFile) {
                const logoError = validateBrandingFile(logoFile)
                if (logoError) throw new Error(`Logo: ${logoError}`)
                payload.logo_base64 = await fileToBase64(logoFile)
                payload.logo_filename = logoFile.name
                payload.logo_content_type = logoFile.type
                payload.clear_logo = false
            }

            if (faviconFile) {
                const faviconError = validateBrandingFile(faviconFile)
                if (faviconError) throw new Error(`Favicon: ${faviconError}`)
                payload.favicon_base64 = await fileToBase64(faviconFile)
                payload.favicon_filename = faviconFile.name
                payload.favicon_content_type = faviconFile.type
                payload.clear_favicon = false
            }

            const updated = await updateSiteConfiguration(payload)

            setSavedBranding(updated)
            setLogoFile(null)
            setFaviconFile(null)
            setClearLogo(false)
            setClearFavicon(false)

            form.setValues({
                appName: updated.appName,
                appDescription: updated.appDescription,
                primaryColor: updated.primaryColor,
                secondaryColor: updated.secondaryColor
            })

            await refresh()

            notifications.show({
                title: 'Saved',
                message: 'Branding settings updated successfully',
                color: 'green'
            })
        } catch (error) {
            notifications.show({
                title: 'Save failed',
                message: error instanceof Error ? error.message : 'Failed to save branding settings',
                color: 'red'
            })
        }

        setIsSaving(false)
    })

    if (!isAdmin) {
        return <AccessDenied />
    }

    if (isLoading) {
        return <Loading />
    }

    return (
        <Stack p="md" gap="md">
            <Card
                withBorder
                radius="md"
                p="lg"
                style={{
                    background: `linear-gradient(125deg, ${form.values.primaryColor}22 0%, ${form.values.secondaryColor}18 100%)`
                }}
            >
                <Group justify="space-between" align="flex-start">
                    <Box>
                        <Title order={3}>Branding Studio</Title>
                        <Text size="sm" c="dimmed">
                            Configure shell identity, colors, and visual assets without code edits.
                        </Text>
                    </Box>
                    <Badge variant="light">Live Preview</Badge>
                </Group>

                <Paper withBorder radius="md" p="md" mt="md">
                    <Group align="center" gap="md">
                        <BrandMark branding={previewBranding} size={56} radius={14} />
                        <Box>
                            <Text fw={700}>{previewBranding.appName}</Text>
                            <Text size="sm" c="dimmed">{previewBranding.appDescription}</Text>
                        </Box>
                    </Group>
                </Paper>
            </Card>

            <Alert icon={<AlertCircle size={16} />} color="blue" variant="light">
                This step keeps compatibility with your current deployment while moving shell branding out of hardcoded source values.
            </Alert>

            <form onSubmit={handleSubmit}>
                <Card withBorder radius="md" p="lg">
                    <Stack gap="md">
                        <Title order={4}>Identity</Title>
                        <TextInput
                            label="App Name"
                            placeholder="GroupFlow"
                            {...form.getInputProps('appName')}
                        />
                        <TextInput
                            label="App Description"
                            placeholder="Open-source ERP for group operations, finance, and workflow management."
                            {...form.getInputProps('appDescription')}
                        />

                        <Divider />

                        <Title order={4}>Colors</Title>
                        <Group grow align="flex-start">
                            <ColorInput
                                label="Primary Color"
                                format="hex"
                                swatches={['#0f766e', '#0369a1', '#1d4ed8', '#b45309', '#374151']}
                                {...form.getInputProps('primaryColor')}
                            />
                            <ColorInput
                                label="Secondary Color"
                                format="hex"
                                swatches={['#334155', '#14532d', '#7c2d12', '#1f2937', '#0f172a']}
                                {...form.getInputProps('secondaryColor')}
                            />
                        </Group>

                        <Divider />

                        <Title order={4}>Assets</Title>
                        <Group grow align="flex-start">
                            <Stack gap="xs">
                                <FileInput
                                    label="Logo"
                                    placeholder="Upload logo"
                                    description="PNG, JPEG, WebP, SVG, or ICO up to 1 MB."
                                    accept={BRANDING_ASSET_ACCEPT_ATTRIBUTE}
                                    value={logoFile}
                                    onChange={(file) => {
                                        if (file) {
                                            const error = validateBrandingFile(file)
                                            if (error) {
                                                notifications.show({
                                                    title: 'Invalid logo',
                                                    message: error,
                                                    color: 'red'
                                                })
                                                return
                                            }
                                        }
                                        setLogoFile(file)
                                        if (file) setClearLogo(false)
                                    }}
                                    clearable
                                />
                                {currentLogo && (
                                    <Image
                                        src={currentLogo}
                                        alt="Current logo preview"
                                        h={56}
                                        w={56}
                                        radius="sm"
                                        fit="cover"
                                    />
                                )}
                                <Button
                                    variant="subtle"
                                    color="red"
                                    size="xs"
                                    disabled={!currentLogo && !logoFile}
                                    onClick={() => {
                                        setLogoFile(null)
                                        setClearLogo(true)
                                    }}
                                >
                                    Remove logo
                                </Button>
                            </Stack>

                            <Stack gap="xs">
                                <FileInput
                                    label="Favicon"
                                    placeholder="Upload favicon"
                                    description="PNG, JPEG, WebP, SVG, or ICO up to 1 MB."
                                    accept={BRANDING_ASSET_ACCEPT_ATTRIBUTE}
                                    value={faviconFile}
                                    onChange={(file) => {
                                        if (file) {
                                            const error = validateBrandingFile(file)
                                            if (error) {
                                                notifications.show({
                                                    title: 'Invalid favicon',
                                                    message: error,
                                                    color: 'red'
                                                })
                                                return
                                            }
                                        }
                                        setFaviconFile(file)
                                        if (file) setClearFavicon(false)
                                    }}
                                    clearable
                                />
                                {currentFavicon && (
                                    <Image
                                        src={currentFavicon}
                                        alt="Current favicon preview"
                                        h={32}
                                        w={32}
                                        radius="sm"
                                        fit="cover"
                                    />
                                )}
                                <Button
                                    variant="subtle"
                                    color="red"
                                    size="xs"
                                    disabled={!currentFavicon && !faviconFile}
                                    onClick={() => {
                                        setFaviconFile(null)
                                        setClearFavicon(true)
                                    }}
                                >
                                    Remove favicon
                                </Button>
                            </Stack>
                        </Group>

                        <Divider />

                        <Group justify="space-between">
                            <Button
                                variant="default"
                                leftSection={<RotateCcw size={16} />}
                                onClick={resetEdits}
                                disabled={isSaving}
                            >
                                Reset edits
                            </Button>
                            <Button
                                type="submit"
                                leftSection={<Save size={16} />}
                                loading={isSaving}
                            >
                                Save branding
                            </Button>
                        </Group>
                    </Stack>
                </Card>
            </form>
        </Stack>
    )
}
