import { useState, useEffect, useRef, useMemo } from 'react'
import { IconExternalLink, IconCopy } from '@tabler/icons-react'
import { useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { useDrawer } from '../shell/drawerStack'
import { useDispatch } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import CompanyFormWithFooter from './companyForm'
import { hasEditAccess } from '@/lib/auth/authorization'
import { downloadFile, getCompanyList } from '@/lib/IO'
import Loading from '@/components/ui/loading'
import {
    Building2, User2, Receipt, DollarSign, Calendar, Landmark, FileText,
} from 'lucide-react'
import {
    Box, Stack, Group, Text, Table, Button, ActionIcon, Tooltip
} from "@mantine/core"

interface CompanyViewProps {
    companyId: string
}

export default function CompanyView({ companyId }: CompanyViewProps) {

    const { pushDrawer, closeDrawer, stack } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        companies: false,
    })

    const companies = useSelector((state: RootState) => state.data.companies)
    const [copiedIban, setCopiedIban] = useState<string | null>(null)

    const canEdit = useMemo(() => hasEditAccess('companies'), [])

    const company = useMemo(() => {
        return companies.data.find(c => c.id === companyId)!
    }, [companies.data, companyId])

    useEffect(() => {
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
    }, [companies.didFetch, dispatch])

    const handleEdit = () => {
        const { content, footer } = CompanyFormWithFooter({
            companyId,
            company,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const handleOpenLicense = async () => {
        if (!company.has_file) return
        try {
            const url = await downloadFile('company', company.id)
            if (url) {
                window.open(url, '_blank')
                setTimeout(() => URL.revokeObjectURL(url), 1000)
            }
        } catch (error) {
            console.error('Error opening license file:', error)
        }
    }

    const daysUntilExpiry = Math.abs(getDaysUntilExpiry(company.license_expiry))
    const isExpired = new Date(company.license_expiry) <= new Date()

    const handleCopyIban = (iban: string) => {
        navigator.clipboard.writeText(iban)
        setCopiedIban(iban)
        setTimeout(() => setCopiedIban(null), 2000)
    }

    if (!companies.didFetch || Object.values(fetchingRef.current).some(v => v)) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <Building2 size={24} className="text-muted-foreground" />
                        <Text size="xl" fw={700}>{company.name}</Text>
                    </Group>
                    {canEdit && (
                        <Button
                            variant="subtle"
                            color="gray"
                            radius="md"
                            size="sm"
                            onClick={handleEdit}
                            ml="auto"
                        >
                            Edit
                        </Button>
                    )}
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{border: '1px solid var(--mantine-color-gray-2)'}}
            >
                <Group justify="space-between" mb="md">
                    <Group gap="xs">
                        <User2 size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Company Information</Text>
                    </Group>
                    {company.website && (
                        <Button
                            variant="outline"
                            color="indigo"
                            radius="md"
                            size="xs"
                            leftSection={<IconExternalLink size="1rem" />}
                            onClick={() => window.open(company.website!, '_blank')}
                        >
                            View Website
                        </Button>
                    )}
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Building2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Authority:</Text>
                        <Text size="sm">{company.authority}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <User2 size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Owner:</Text>
                        <Text size="sm">{company.owner}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>VAT Registration:</Text>
                        <Text size="sm">{company.vat_reg || 'Not provided'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Tax Registration:</Text>
                        <Text size="sm">{company.ctax_reg || 'Not provided'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>License Issue:</Text>
                        <Text size="sm">{new Date(company.license_issue).toISOString().split('T')[0]}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>License Expiry:</Text>
                        <Text size="sm">{new Date(company.license_expiry).toISOString().split('T')[0]}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" mb="md">
                    <Group gap="xs">
                        <FileText size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>License Status</Text>
                    </Group>
                    {company.has_file && (
                        <Button
                            variant="outline"
                            color="indigo"
                            radius="md"
                            size="xs"
                            leftSection={<IconExternalLink size="1rem" />}
                            onClick={handleOpenLicense}
                        >
                            View License
                        </Button>
                    )}
                </Group>
                <Stack gap="md">
                    <Group justify="space-between">
                        <Text size="sm">{isExpired ? 'Days Since Expiry:' : 'Days Until Expiry:'}</Text>
                        <Text
                            size="sm"
                            className={`font-medium ${
                                isExpired || daysUntilExpiry < 30
                                    ? 'text-red-600'
                                    : 'text-gray-600'
                            }`}
                        >
                            {daysUntilExpiry} days
                        </Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Landmark size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Bank Accounts</Text>
                </Group>
                <Table w="100%">
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th>Bank Name</Table.Th>
                            <Table.Th>Currency</Table.Th>
                            <Table.Th ta="right">IBAN</Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {company.bank_accounts.map((account, index) => (
                            <Table.Tr key={index}>
                                <Table.Td>{account.bank_name}</Table.Td>
                                <Table.Td>{account.currency}</Table.Td>
                                <Table.Td align="right">
                                    <Group gap="xs" justify="flex-end">
                                        <Text>{account.iban}</Text>
                                        <Tooltip
                                            label="Copied!"
                                            opened={copiedIban === account.iban}
                                            position="top"
                                        >
                                            <ActionIcon
                                                variant="subtle"
                                                size="sm"
                                                onClick={() => handleCopyIban(account.iban)}
                                            >
                                                <IconCopy size="1rem" />
                                            </ActionIcon>
                                        </Tooltip>
                                    </Group>
                                </Table.Td>
                            </Table.Tr>
                        ))}
                        {company.bank_accounts.length === 0 && (
                            <Table.Tr>
                                <Table.Td colSpan={3}>
                                    <Text c="dimmed" ta="center">
                                        No bank accounts added
                                    </Text>
                                </Table.Td>
                            </Table.Tr>
                        )}
                    </Table.Tbody>
                </Table>
            </Box>
        </Stack>
    )
}

function getDaysUntilExpiry(expiryDate: number): number {
    const today = new Date()
    const expiry = new Date(expiryDate)
    const diffTime = expiry.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}