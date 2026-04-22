import { companyStruct } from "@/lib/interface"
import { DateInput } from "@mantine/dates"
import { useForm } from "@mantine/form"
import { useEffect, useRef, useState } from "react"
import { useSelector, useDispatch } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { IconExternalLink, IconPlus, IconTrash, IconUpload } from "@tabler/icons-react"
import { Company } from "@prisma/client"
import { JsonValue } from "@prisma/client/runtime/library"
import Loading from "@/components/ui/loading"
import { downloadFile, getCompanyList, insertCompany, updateCompany } from "@/lib/IO"
import {
    Box, Button, Group, Stack, TextInput, ActionIcon, Text, FileInput
} from "@mantine/core"
import {
    Building2, User2, Receipt, DollarSign, Calendar,
    FileText, Landmark, Save, Building, CreditCard,
} from 'lucide-react'

interface Props {
    company?: companyStruct
    companyId?: string
    close: () => void
    refresh: () => void
}

function CompanyForm({ companyId, company: initialCompany, refresh, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        companies: false,
    })

    const companies = useSelector((state: RootState) => state.data.companies)
    const company = companies.data.find(c => c.id === companyId) || initialCompany

    const [licenseFile, setLicenseFile] = useState<File | null>(null)


    useEffect(() => {
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
    }, [companies.didFetch, dispatch])

    const form = useForm<companyStruct>({
        initialValues: {
            id: company?.id || '',
            name: company?.name || '',
            owner: company?.owner || '',
            vat_reg: company?.vat_reg || '',
            ctax_reg: company?.ctax_reg || '',
            license_issue: company?.license_issue ? company.license_issue : Date.now(),
            license_expiry: company?.license_expiry ? company.license_expiry : Date.now(),
            bank_accounts: company?.bank_accounts || [],
            has_file: company?.has_file || false,
            authority: company?.authority || '',
            website: company?.website || '',
            file: company?.file || null,
        },
        validate: {
            name: (value) => (value ? null : 'Company name is required'),
            owner: (value) => (value ? null : 'Owner name is required'),
            authority: (value) => (value ? null : 'Authority is required'),
            bank_accounts: {
                bank_name: (value) => (value ? null : 'Bank name is required'),
                iban: (value) => (value ? null : 'IBAN is required'),
                currency: (value) => (value ? null : 'Currency is required')
            }
        }
    })

    const handleOpenLicense = async () => {
        if (!company?.has_file) return
        try {
            const url = await downloadFile('company', company.id)
            if (url) {
                window.open(url, '_blank')
                setTimeout(() => URL.revokeObjectURL(url), 1000)
            }
        } catch (error) {
            console.error('Error getting license URL:', error)
        }
    }

    const handleSubmit = async (values: companyStruct) => {

        const toWrite: Company = {
            ...values,
            bank_accounts: (values.bank_accounts || []) as unknown as JsonValue,
            license_issue: new Date(values.license_issue),
            license_expiry: new Date(values.license_expiry),
        }

        try {
            dispatch(dataStore.companiesLoading())
            if (company?.id) {
                await updateCompany(toWrite, licenseFile)
            } else {
                await insertCompany(toWrite, licenseFile)
            }
            refresh()
            close()
            form.reset()
            dispatch(dataStore.companiesLoaded())
        } catch (error) {
            console.error("Error saving company:", error)
        } finally {
            dispatch(dataStore.companiesLoaded())
        }
    }

    if (!companies.didFetch || fetchingRef.current.companies) {
        return <Loading />
    }
    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Building2 size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {company ? "Edit Company" : "New Company"}
                    </Text>
                </Group>
            </Box>

            <form id="company-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Building size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Company Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Company Name"
                                placeholder="Enter company name"
                                leftSection={<Building2 size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('name')}
                                radius="md"
                            />
                            <TextInput
                                label="Issuing Authority"
                                placeholder="Enter issuing authority"
                                leftSection={<Landmark size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('authority')}
                                radius="md"
                            />
                            <TextInput
                                label="Owner Name"
                                placeholder="Enter owner name"
                                leftSection={<User2 size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('owner')}
                                radius="md"
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Receipt size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Registration Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="VAT Registration"
                                placeholder="Enter VAT registration number"
                                leftSection={<DollarSign size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('vat_reg')}
                                radius="md"
                            />
                            <TextInput
                                label="Corporate Tax Registration"
                                placeholder="Enter corporate tax registration"
                                leftSection={<Receipt size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('ctax_reg')}
                                radius="md"
                            />
                            <DateInput
                                label="License Issue Date"
                                placeholder="Select issue date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                value={new Date(form.values.license_issue)}
                                onChange={(date) => form.setFieldValue('license_issue', date?.getTime() || Date.now())}
                            />
                            <DateInput
                                label="License Expiry Date"
                                placeholder="Select expiry date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                value={new Date(form.values.license_expiry)}
                                onChange={(date) => form.setFieldValue('license_expiry', date?.getTime() || Date.now())}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>License Document</Text>
                        </Group>

                        <Stack gap="md">
                            <FileInput
                                label="Trade License"
                                placeholder="Click or drag to upload PDF"
                                accept="application/pdf"
                                radius="md"
                                leftSection={<IconUpload size="1.2rem" />}
                                value={licenseFile}
                                onChange={setLicenseFile}
                            />
                            {company?.has_file  && (
                                <Button
                                    variant="outline"
                                    leftSection={<IconExternalLink size="1rem" />}
                                    onClick={handleOpenLicense}
                                    color="indigo"
                                    radius="md"
                                >
                                    View Current License
                                </Button>
                            )}
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group justify="space-between" mb="md">
                            <Group gap="xs">
                                <CreditCard size={18} className="text-muted-foreground" />
                                <Text size="lg" fw={600}>Bank Accounts</Text>
                            </Group>
                            <Button
                                leftSection={<IconPlus size="1rem" />}
                                onClick={() => form.insertListItem('bank_accounts', {
                                    bank_name: '',
                                    iban: '',
                                    currency: ''
                                })}
                                variant="outline"
                                size="xs"
                                radius="md"
                            >
                                Add Account
                            </Button>
                        </Group>

                        <Stack gap="md">
                            {form.values.bank_accounts.map((_, index) => (
                                <Box
                                    key={index}
                                    className="bg-gray-50 rounded-lg p-4"
                                    style={{ border: '1px solid var(--mantine-color-gray-3)' }}
                                >
                                    <Group justify="space-between" mb="xs">
                                        <Text size="sm" fw={500}>Account {index + 1}</Text>
                                        <ActionIcon
                                            color="red"
                                            variant="subtle"
                                            onClick={() => form.removeListItem('bank_accounts', index)}
                                        >
                                            <IconTrash size="1rem" />
                                        </ActionIcon>
                                    </Group>
                                    <Stack gap="xs">
                                        <TextInput
                                            placeholder="Enter bank name"
                                            {...form.getInputProps(`bank_accounts.${index}.bank_name`)}
                                            radius="md"
                                        />
                                        <TextInput
                                            placeholder="Enter IBAN"
                                            {...form.getInputProps(`bank_accounts.${index}.iban`)}
                                            radius="md"
                                        />
                                        <TextInput
                                            placeholder="Enter currency"
                                            {...form.getInputProps(`bank_accounts.${index}.currency`)}
                                            radius="md"
                                        />
                                    </Stack>
                                </Box>
                            ))}
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ companyId }: Props) {

    const loading = useSelector((state: RootState) => state.data.companies.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="company-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {companyId ? "Update Company" : "Create Company"}
            </Button>
        </Group>
    )
}

export default function CompanyFormWithFooter({ companyId, company, refresh, close }: Props) {
    return {
        content: <CompanyForm
            companyId={companyId}
            company={company}
            refresh={refresh}
            close={close}
        />,
        footer: <SubmitButton companyId={companyId} company={company} refresh={refresh} close={close} />
    }
}