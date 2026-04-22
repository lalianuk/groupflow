import { Button, Group, Stack, Box, Text, TextInput, Select, Checkbox } from "@mantine/core"
import { useForm } from "@mantine/form"
import { PlusCircle, Edit, Building2, DollarSign, Save } from 'lucide-react'
import { useDrawer } from "../shell/drawerStack"
import { AccountType, currencyTypes } from "@/lib/interface"
import { LedgerMetadata, StatementMetadata } from "@prisma/client"
import { createAccount, editAccount, getCompanyList } from "@/lib/IO"
import { useDispatch, useSelector } from "react-redux"
import { useEffect, useRef } from "react"
import { dataStore } from "@/redux/dataSlice"
import { RootState } from "@/redux/store"

interface props {
    type: AccountType
    refresh: (accountId?: string) => void
    existingAccount?: LedgerMetadata | StatementMetadata
}

function AccountForm({ existingAccount, type, refresh }: props) {

    const dispatch = useDispatch()
    const { closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        companies: false
    })
    const companies = useSelector((state: RootState) => state.data.companies)

    useEffect(() => {
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
    }, [companies, dispatch])

    const form = useForm({
        initialValues: {
            display_name: existingAccount?.display_name || '',
            currency: existingAccount?.currency || currencyTypes.AED,
            company_id: existingAccount?.company_id || null,
            is_cash: (existingAccount as LedgerMetadata)?.is_cash || false
        },
        validate: {
            display_name: (value: string) => (!value.trim() ? 'Display name is required' : null),
        }
    })

    const handleSubmit = async () => {

        const accountId = existingAccount?.id || form.values.display_name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')

        const baseData = {
            id: accountId,
            display_name: form.values.display_name,
            currency: form.values.currency,
            company_id: form.values.company_id,
        }
        const accountData = type === 'ledgers'
            ? { ...baseData, is_cash: form.values.is_cash }
            : baseData

        let result
        if (existingAccount) {
            result = await editAccount(type, accountData as any)
        } else {
            result = await createAccount(type, accountData as any)
        }

        if (result?.success) {
            refresh(result.data.id)
            closeDrawer(stack.length-1)
        }
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    {existingAccount ? (
                        <Edit size={24} className="text-muted-foreground" />
                    ) : (
                        <PlusCircle size={24} className="text-muted-foreground" />
                    )}
                    <Text size="xl" fw={700}>
                        {existingAccount ? 'Edit Account' : 'Create New Account'}
                    </Text>
                </Group>
            </Box>

            <form id="account-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Building2 size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Account Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Display Name"
                                placeholder="Enter account display name"
                                radius="md"
                                leftSection={<Building2 size={16} className="text-muted-foreground" />}
                                {...form.getInputProps('display_name')}
                            />

                            <Select
                                label="Currency"
                                placeholder="Select currency"
                                radius="md"
                                leftSection={<DollarSign size={16} className="text-muted-foreground" />}
                                data={Object.values(currencyTypes).map(currency => ({
                                    value: currency,
                                    label: currency
                                }))}
                                allowDeselect={false}
                                {...form.getInputProps('currency')}
                            />
                            <Select
                                label="Company"
                                placeholder="Select company"
                                radius="md"
                                leftSection={<Building2 size={16} className="text-muted-foreground" />}
                                data={companies.data.map(company => ({
                                    value: company.id,
                                    label: company.name
                                }))}
                                {...form.getInputProps('company_id')}
                            />
                            {type === 'ledgers' && (
                                <Checkbox
                                    label="Cash Account"
                                    radius="md"
                                    {...form.getInputProps('is_cash', { type: 'checkbox' })}
                                />
                            )}
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

export default function AccountFormWithFooter(props: props) {
    return {
        content: <AccountForm {...props} />,
        footer: (
            <Group justify="flex-end">
                <Button
                    type="submit"
                    form="account-form"
                    variant="outline"
                    color="indigo"
                    radius="md"
                    leftSection={<Save size={16} />}
                >
                    {props.existingAccount ? 'Edit Account' : 'Create Account'}
                </Button>
            </Group>
        )
    }
}