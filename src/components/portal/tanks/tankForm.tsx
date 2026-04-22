import { useForm } from "@mantine/form"
import { useEffect, useMemo, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { tankStruct } from "@/lib/interface"
import { DateInput } from "@mantine/dates"
import { IconPlus } from '@tabler/icons-react'
import Loading from "@/components/ui/loading"
import { Contact, Tank } from "@prisma/client"
import {
    Box, Button, Group, NumberInput, Stack, TextInput, Text,
    Select, Textarea, SegmentedControl, MultiSelect
} from "@mantine/core"
import {
    CircleDollarSign, Hash, MapPin, Clipboard,
    Save, Cylinder, CircleUser, Calendar
} from 'lucide-react'
import {
    getCompanyList, getContactList, getInvoiceList, getTankList,
    insertContact, insertTank, updateTank
} from "@/lib/IO"

interface Props {
    tankId?: string
    close: () => void
}

function TankForm({ tankId, close }: Props) {

    const dispatch = useDispatch()

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const companies = useSelector((state: RootState) => state.data.companies)
    const tanks = useSelector((state: RootState) => state.data.tanks)

    const fetchingRef = useRef({
        contacts: false,
        companies: false,
        tanks: false,
        purchases: false,
    })

    const [selectedContactName, setSelectedContactName] = useState('')

    useEffect(() => {
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
    }, [contacts, companies, purchases, tanks, fetchingRef, dispatch])

    const tank = useMemo(() => {
        if (!tankId) return null
        return tanks.data.find(t => t.id === tankId)
    }, [tankId, tanks.data])

    const form = useForm<tankStruct>({
        initialValues: {
            id: tank?.id || '',
            capacity_total: tank?.capacity_total || 0,
            capacity_service: tank?.capacity_service || 0,
            number: tank?.number || '',
            location: tank?.location || '',
            type: tank?.type || 'fixed',
            cost_per_cbm: tank?.cost_per_cbm || 0,
            contract_start: tank?.contract_start || Date.now(),
            contract_end: tank?.contract_end || Date.now(),
            current_volume: tank?.current_volume || 0,
            current_cargo: tank?.current_cargo || '',
            current_cbm_mt: tank?.current_cbm_mt || 0,
            contact_id: tank?.contact_id || '',
            company_id: tank?.company_id || '',
            notes: tank?.notes || '',
            status: tank?.status || 'empty',
            is_active: tank?.is_active || true,
        },
        validate: {
            capacity_total: (value) => (value > 0 ? null : 'Total capacity must be greater than 0'),
            capacity_service: (value, values) => {
                if (value <= 0) return 'Operational capacity must be greater than 0'
                if (value > values.capacity_total) return 'Operational capacity cannot exceed total capacity'
                return null
            },
            number: (value) => (value ? null : 'Tank number is required'),
            location: (value) => (value ? null : 'Location is required'),
            type: (value) => (value ? null : 'Tank type is required'),
            cost_per_cbm: (value) => (value >= 0 ? null : 'Cost per CBM must be 0 or greater'),
            contact_id: (value) => (value ? null : 'Terminal is required'),
            company_id: (value) => (value ? null : 'Company is required'),
        }
    })

    const handleSubmit = async (values: tankStruct) => {
        dispatch(dataStore.tanksLoading())

        const tank: Tank = {
            ...values,
            contract_start: new Date(values.contract_start),
            contract_end: new Date(values.contract_end),
        }
        try {
            if (tankId) {
                await updateTank(tank)
            } else {
                await insertTank(tank)
            }
            dispatch(dataStore.refreshData())
            close()
        } catch (error) {
            console.error("Error submitting tank:", error)
        }
        dispatch(dataStore.tanksLoaded())
    }

    const handleCreateContact = () => {
        const contact: Contact = {
            type: 'supplier',
            name: selectedContactName!,
            id: '',
            created_at: new Date(),
            contact_name: null,
            contact_email: null,
            contact_number: null,
            notes: null,
        }
        insertContact(contact).then(() => {
            dispatch(dataStore.refreshData())
        })
    }

    useEffect(() => {
        const contact = contacts?.data.find(c => c.name === selectedContactName)
        if (contact) {
            form.setFieldValue('contact_id', contact.id)
        }
    }, [selectedContactName, form, contacts.data])

    if (!tanks.didFetch || Object.values(fetchingRef.current).some(value => value)) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Cylinder size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {tankId ? "Edit Tank" : "New Tank"}
                    </Text>
                </Group>
            </Box>

            <form id="tank-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Cylinder size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Tank Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Tank Number"
                                placeholder="Enter tank number"
                                leftSection={<Hash size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('number')}
                            />

                            <TextInput
                                label="Location"
                                placeholder="Enter tank location"
                                leftSection={<MapPin size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('location')}
                            />

                            <Stack gap="xs">
                                <Text size="sm" fw={500}>Roof Type</Text>
                                <SegmentedControl
                                    data={[
                                        { label: 'Fixed', value: 'fixed' },
                                        { label: 'Floating', value: 'floating' }
                                    ]}
                                    {...form.getInputProps('type')}
                                />
                            </Stack>

                            <NumberInput
                                label="Total Capacity (CBM)"
                                placeholder="Enter total capacity"
                                radius="md"
                                thousandSeparator=","
                                {...form.getInputProps('capacity_total')}
                            />

                            <NumberInput
                                label="Operational Capacity (CBM)"
                                placeholder="Total operational capacity"
                                radius="md"
                                thousandSeparator=","
                                {...form.getInputProps('capacity_service')}
                            />

                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <CircleDollarSign size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Contract Details</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Terminal"
                                placeholder="Select or create terminal"
                                leftSection={<CircleUser size={16} className="text-muted-foreground" />}
                                data={contacts.data.map(contact => ({
                                    value: contact.id,
                                    label: contact.name
                                }))}
                                searchable
                                radius="md"
                                allowDeselect={false}
                                onChange={(value) => {
                                    form.setFieldValue('contact_id', value || '')
                                }}
                                onSearchChange={setSelectedContactName}
                                searchValue={selectedContactName || ''}
                                nothingFoundMessage={
                                    <Button
                                        leftSection={<IconPlus size="1rem" />}
                                        onClick={handleCreateContact}
                                        color="indigo"
                                        variant="outline"
                                        size="sm"
                                        radius="md"
                                    >
                                        Create {selectedContactName}
                                    </Button>
                                }
                                disabled={!contacts.didFetch}
                                value={form.values.contact_id}
                            />

                            <Select
                                label="Company"
                                placeholder="Select company"
                                data={companies.data.map(company => ({
                                    value: company.id!,
                                    label: company.name
                                }))}
                                searchable
                                radius="md"
                                {...form.getInputProps('company_id')}
                            />

                            <NumberInput
                                label="Cost per CBM"
                                placeholder="AED cost per CBM"
                                radius="md"
                                thousandSeparator=","
                                decimalScale={4}
                                prefix="AED "
                                {...form.getInputProps('cost_per_cbm')}
                            />

                            <DateInput
                                label="Contract Start"
                                placeholder="Select start date"
                                radius="md"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                value={new Date(form.values.contract_start)}
                                onChange={(date) => form.setFieldValue('contract_start', date?.getTime() || Date.now())}
                            />

                            <DateInput
                                label="Contract End"
                                placeholder="Select end date"
                                radius="md"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                value={new Date(form.values.contract_end)}
                                onChange={(date) => form.setFieldValue('contract_end', date?.getTime() || Date.now())}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Clipboard size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Additional Information</Text>
                        </Group>

                        <Textarea
                            label="Notes"
                            placeholder="Enter any additional notes"
                            radius="md"
                            autosize
                            minRows={3}
                            {...form.getInputProps('notes')}
                        />

                        {form.values.contact_id? (
                            <MultiSelect
                                searchable
                                label="Invoices"
                                placeholder="Select any related invoices"
                                data={purchases.data
                                    .filter(i => i.contact_id === form.values.contact_id)
                                    .map(invoice => ({
                                        value: invoice.id,
                                        label: invoice.number
                                    }))}
                                radius="md"
                                {...form.getInputProps('invoice_id')}
                            />
                        ) : null}
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ tankId }: Props) {
    const loading = useSelector((state: RootState) => state.data.tanks.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="tank-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {tankId ? "Update Tank" : "Create Tank"}
            </Button>
        </Group>
    )
}

export default function TankFormWithFooter({ tankId, close }: Props) {
    return {
        content: <TankForm
            tankId={tankId}
            close={close}
        />,
        footer: <SubmitButton tankId={tankId} close={close} />
    }
}
