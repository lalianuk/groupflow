import { DateInput } from "@mantine/dates"
import { useForm } from "@mantine/form"
import { useState, useEffect, useMemo, useRef } from "react"
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { useSelector, useDispatch } from 'react-redux'
import { Contact, Invoice } from "@prisma/client"
import { currencyFormatter } from "@/lib/utils"
import { JsonValue } from "@prisma/client/runtime/library"
import { invoiceStatusTypes, invoiceStruct, currencyTypes } from "@/lib/interface"
import Loading from "@/components/ui/loading"
import {
    IconPlus, IconUpload, IconExternalLink, IconAlertCircle
} from '@tabler/icons-react'
import {
    Box, Button, Group, NumberInput, Stack,
    TextInput, Text, Select, FileInput, MultiSelect, Table, Alert, SegmentedControl
} from "@mantine/core"
import {
    Building2, Calendar, Receipt, Clock, Info,
    TextIcon, CircleUser, Folder, Save, FileText, Cylinder
} from 'lucide-react'
import {
    downloadFile, getCompanyList, getContactList, getInvoiceList, updateTank,
    getProjectList, getTankList, insertContact, insertInvoice, updateInvoice,
    getChartOfAccountsList
} from "@/lib/IO"

interface Props {
    invoiceId?: string
    invoice?: invoiceStruct
    type: 'sale' | 'purchase'
    close: () => void
}

function InvoiceForm({ invoiceId, invoice: initialInvoice, type, close }: Props) {

    const dispatch = useDispatch()

    const fetching = useRef({
        contacts: false,
        projects: false,
        companies: false,
        sales: false,
        purchases: false,
        tanks: false,
        chart: false,
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const projects = useSelector((state: RootState) => state.data.projects)
    const companies = useSelector((state: RootState) => state.data.companies)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const tanks = useSelector((state: RootState) => state.data.tanks)
    const chart = useSelector((state: RootState) => state.data.chart)

    const [selectedContactName, setSelectedContactName] = useState<string | null>(null)
    const [invoiceFile, setInvoiceFile] = useState<File | null>(null)
    const [selectedProjects, setSelectedProjects] = useState<string[]>([])
    const [projectAllocations, setProjectAllocations] = useState<{[key: string]: number}>({})
    const [allocationError, setAllocationError] = useState<string | null>(null)
    const [isInventory, setIsInventory] = useState<boolean>(false)
    const [inventoryTanks, setInventoryTanks] = useState<{[tankId: string]: number}>({})
    const [inventoryError, setInventoryError] = useState<string | null>(null)

    useEffect(() => {
        if (!sales.didFetch && !fetching.current.sales) {
            fetching.current.sales = true
            getInvoiceList('sale').then((data) => {
                dispatch(dataStore.setSales(data))
                fetching.current.sales = false
            })
        }
        if (!purchases.didFetch && !fetching.current.purchases) {
            fetching.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetching.current.purchases = false
            })
        }
        if (!contacts.didFetch && !fetching.current.contacts) {
            fetching.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetching.current.contacts = false
            })
        }
        if (!projects.didFetch && !fetching.current.projects) {
            fetching.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetching.current.projects = false
            })
        }
        if (!companies.didFetch && !fetching.current.companies) {
            fetching.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetching.current.companies = false
            })
        }
        if (!tanks.didFetch && !fetching.current.tanks) {
            fetching.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetching.current.tanks = false
            })
        }
        if (!chart.didFetch && !fetching.current.chart) {
            fetching.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetching.current.chart = false
            })
        }
    }, [
        sales.didFetch, purchases.didFetch, contacts.didFetch, chart.didFetch,
        projects.didFetch, companies.didFetch, tanks.didFetch, dispatch, fetching
    ])

    const invoice = useMemo(() => {
        if (invoiceId) {
            return [...sales.data, ...purchases.data].find(i => i.id === invoiceId) || initialInvoice
        }
        return initialInvoice
    }, [invoiceId, initialInvoice, sales, purchases])

    const availableCompanies = useMemo(() =>
        companies.data.map(c => ({
            value: c.id!,
            label: c.name
        })),
        [companies]
    )

    const contactOptions = useMemo(() =>
        contacts.data.map(contact => ({
            value: contact.id,
            label: contact.name
        })),
        [contacts]
    )

    const categoryOptions = useMemo(() =>
        chart.data
            .filter(c => type === 'sale' ? c.category === 'revenue' : c.category === 'expense')
            .map(c => ({
                value: c.id,
                label: c.name
        })),
        [chart, type]
    )

    const form = useForm<invoiceStruct>({
        initialValues: {
            type: type,
            contact_id: invoice?.contact_id || '',
            number: invoice?.number || '',
            date: invoice?.date || Date.now(),
            amount: invoice?.amount || 0,
            item: invoice?.item || '',
            due: invoice?.due || Date.now(),
            id: invoice?.id || '',
            company_id: invoice?.company_id || '',
            has_file: invoice?.has_file || false,
            file: invoice?.file || null,
            project_allocations: invoice?.project_allocations || {},
            contact: invoice?.contact || '',
            status: invoice?.status || invoiceStatusTypes.pending,
            paid: invoice?.paid || 0,
            outstanding: invoice?.outstanding || 0,
            chart_id: invoice?.chart_id || '',
            is_inventory: invoice?.is_inventory || false,
        },
        validate: {
            contact_id: (value) => (value ? null : 'Contact is required'),
            number: (value) => (value ? null : 'Invoice number is required'),
            date: (value) => (value ? null : 'Invoice date is required'),
            amount: (value) => (value > 0 ? null : 'Amount must be greater than 0'),
            item: (value) => (value ? null : 'Description is required'),
            due: (value) => (value ? null : 'Due date is required'),
            company_id: (value) => (value ? null : 'Company is required'),
            chart_id: (value, values) => {
                if (values.is_inventory) return null
                return value ? null : 'Category is required'
            },
        },
    })

    const handleOpenInvoiceFile = async () => {
        if (!invoice?.has_file) return
        try {
            const url = await downloadFile('invoice', invoice.id!)
            if (url) {
                window.open(url, '_blank')
                setTimeout(() => URL.revokeObjectURL(url), 1000)
            }
        } catch (error) {
            console.error('Error opening license file:', error)
        }
    }

    const validateAllocations = () => {
        if (selectedProjects.length === 0) return true
        const total = Object.values(projectAllocations).reduce((sum, amount) => sum + amount, 0)
        if (Math.abs(total - form.values.amount) > 0.01) {
            setAllocationError("Total allocated amount must match invoice amount")
            return false
        }
        return true
    }

    const validateInventory = () => {
        if (!isInventory) return true

        setInventoryError(null)

        if (Object.keys(inventoryTanks).length === 0) {
            setInventoryError("At least one tank must be selected for inventory transactions")
            return false
        }

        // Check for any zero or negative volumes
        for (const [tankId, volume] of Object.entries(inventoryTanks)) {
            if (volume <= 0) {
                const tank = tanks.data.find(t => t.id === tankId)
                setInventoryError(`Tank ${tank?.number || 'Unknown'} must have a volume greater than 0`)
                return false
            }
        }

        if (type === 'purchase') {
            for (const [tankId, volume] of Object.entries(inventoryTanks)) {
                const tank = tanks.data.find(t => t.id === tankId)
                if (!tank) continue

                const availableCapacity = tank.capacity_service - tank.current_volume
                if (volume > availableCapacity) {
                    setInventoryError(`Tank ${tank.number} exceeds available capacity. Available: ${availableCapacity.toLocaleString()} MT, Entered: ${volume.toLocaleString()} MT`)
                    return false
                }
            }
        } else if (type === 'sale') {
            const cargoTypes = new Set<string>()
            for (const [tankId, volume] of Object.entries(inventoryTanks)) {
                const tank = tanks.data.find(t => t.id === tankId)
                if (!tank) continue

                if (volume > tank.current_volume) {
                    setInventoryError(`Tank ${tank.number} exceeds available volume. Available: ${tank.current_volume.toLocaleString()} MT, Entered: ${volume.toLocaleString()} MT`)
                    return false
                }

                if (tank.current_cargo) {
                    cargoTypes.add(tank.current_cargo.toLowerCase().trim())
                }
            }

            if (cargoTypes.size > 1) {
                setInventoryError("Cannot mix different cargo types in a single sale")
                return false
            }
        }

        return true
    }

    const handleSubmit = async (values: invoiceStruct) => {
        if (!validateAllocations()) return
        if (!validateInventory()) return

        const finalize = () => {
            dispatch(dataStore.refreshData())
            close()
            form.reset()
            type === 'sale' ? dispatch(dataStore.salesLoaded()) : dispatch(dataStore.purchasesLoaded())
        }

        type === 'sale' ? dispatch(dataStore.salesLoading()) : dispatch(dataStore.purchasesLoading())

        const currentNumbers = [...sales.data, ...purchases.data]
            .filter(invoice => invoice.contact_id === values.contact_id)
            .map(invoice => invoice.number.toLowerCase().trim())

        if (currentNumbers.includes(values.number.toLowerCase().trim()) && invoice?.id !== values.id) {
            form.setFieldError('number', 'Invoice number must be unique')
            type === 'sale' ? dispatch(dataStore.salesLoaded()) : dispatch(dataStore.purchasesLoaded())
            return
        }

        const finalValues: Invoice = {
            number: values.number,
            type: values.type,
            id: values.id,
            date: new Date(values.date),
            amount: values.amount,
            item: values.item,
            due: new Date(values.due),
            contact_id: values.contact_id,
            company_id: values.company_id,
            project_allocations: values.project_allocations as unknown as JsonValue,
            file: null,  // not used
            has_file: false,
            chart_id: values.is_inventory ? null : values.chart_id,
            is_inventory: values.is_inventory,
        }

        if (invoice?.id) {
            updateInvoice(finalValues, invoiceFile).then(() => finalize())
        } else {
            insertInvoice(finalValues, invoiceFile).then(() => finalize())
        }
    }

    const handleCreateContact = () => {
        const contact: Contact = {
            type: type === 'sale' ? 'customer' : 'supplier',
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
        if (contact && contact.id !== form.values.contact_id) {
            form.setFieldValue('contact_id', contact.id)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedContactName, contacts?.data])

    useEffect(() => {
        if (invoice?.project_allocations) {
            const projectIds = Object.keys(invoice.project_allocations)
            setSelectedProjects(projectIds)
            setProjectAllocations(invoice.project_allocations)
        }
    }, [invoice?.project_allocations])

    useEffect(() => {
        if (invoice?.project_allocations && Object.keys(projectAllocations).length === 0) {
            return
        }

        const updatedAllocations = { ...projectAllocations }
        Object.keys(updatedAllocations).forEach(projectId => {
            if (!selectedProjects.includes(projectId)) {
                delete updatedAllocations[projectId]
            }
        })
        setProjectAllocations(updatedAllocations)
        setAllocationError(null)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedProjects, invoice])

    useEffect(() => {
        if (invoice?.is_inventory) {
            setIsInventory(true)
            const loadInventoryTransactions = async () => {
                if (invoice?.id) {
                    const response = await fetch(`/api/inventory-transactions?invoiceId=${invoice.id}`, {
                        method: 'GET',
                        credentials: 'include',
                        headers: {'Content-Type': 'application/json'}
                    })
                    if (response.ok) {
                        const transactions = await response.json()
                        const tanksMap: {[tankId: string]: number} = {}
                        transactions.forEach((t: any) => {
                            tanksMap[t.tank_id] = t.volume
                        })
                        setInventoryTanks(tanksMap)
                    }
                }
            }
            loadInventoryTransactions()
        }
    }, [invoice])

    useEffect(() => {
        if (form.values.is_inventory !== isInventory) {
            form.setFieldValue('is_inventory', isInventory)
        }
        if (isInventory && form.values.chart_id) {
            form.setFieldValue('chart_id', null)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isInventory, inventoryTanks])

    if (Object.values(fetching.current).some(value => value) || !chart.didFetch) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">

            <Box py="md">
                <Group gap="xs">
                    <Receipt size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {invoice ? `Edit ${type.charAt(0).toUpperCase() + type.slice(1)}` : `New ${type.charAt(0).toUpperCase() + type.slice(1)}`}
                    </Text>
                </Group>
            </Box>

            <form id="invoice-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box className="bg-white rounded-lg p-4" style={{ border: '1px solid var(--mantine-color-gray-2)' }}>
                        <Group gap="xs" mb="md">
                            <Info size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Contact Details</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Contact"
                                placeholder="Select or create a contact"
                                leftSection={<CircleUser size={16} className="text-muted-foreground" />}
                                data={contactOptions}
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
                                label="Our Company"
                                placeholder="Select a company"
                                leftSection={<Building2 size={16} className="text-muted-foreground" />}
                                data={availableCompanies}
                                radius="md"
                                searchable
                                disabled={!companies.didFetch}
                                allowDeselect={false}
                                {...form.getInputProps('company_id')}
                            />
                        </Stack>
                    </Box>

                    <Box className="bg-white rounded-lg p-4" style={{ border: '1px solid var(--mantine-color-gray-2)' }}>
                        <Group gap="xs" mb="md">
                            <Receipt size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Invoice Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Invoice Number"
                                placeholder="Enter invoice number"
                                leftSection={<Receipt size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('number')}
                            />
                            <DateInput
                                label="Issue Date"
                                placeholder="Select date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                value={new Date(form.values.date)}
                                onChange={(value) => form.setFieldValue('date', value?.getTime() || 0)}
                                error={form.errors.date}
                            />
                            <DateInput
                                label="Due Date"
                                placeholder="Select due date"
                                leftSection={<Clock size={16} className="text-muted-foreground" />}
                                radius="md"
                                value={new Date(form.values.due)}
                                onChange={(value) => form.setFieldValue('due', value?.getTime() || 0)}
                                error={form.errors.due}
                            />
                            <TextInput
                                label="Description"
                                placeholder="Enter item description"
                                leftSection={<TextIcon size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('item')}
                            />
                            {(type === 'purchase' || type === 'sale') && (
                                <Stack gap="xs">
                                    <Text size="sm" fw={500}>
                                        {type === 'purchase' ? 'Purchase Type' : 'Sale Type'}
                                    </Text>
                                    <SegmentedControl
                                        value={isInventory ? 'inventory' : 'direct'}
                                        onChange={(value) => !invoice?.id && setIsInventory(value === 'inventory')}
                                        data={[
                                            {
                                                label: type === 'purchase' ? 'Direct Expense' : 'Direct Revenue',
                                                value: 'direct'
                                            },
                                            {
                                                label: type === 'purchase' ? 'Inventory Purchase' : 'Inventory Sale',
                                                value: 'inventory'
                                            }
                                        ]}
                                        fullWidth
                                        radius="md"
                                        disabled={!!invoice?.id}
                                    />
                                    <Text size="xs" c="dimmed">
                                        {invoice?.id
                                            ? 'Invoice type cannot be changed after creation'
                                            : (isInventory
                                                ? (type === 'purchase'
                                                    ? 'Track goods in tank inventory instead of direct expense'
                                                    : 'Sell goods from existing tank inventory'
                                                  )
                                                : (type === 'purchase'
                                                    ? 'Record as direct expense in chart of accounts'
                                                    : 'Record as direct revenue in chart of accounts'
                                                  )
                                              )
                                        }
                                    </Text>
                                </Stack>
                            )}

                            {!isInventory && (
                                <Select
                                    label="Category"
                                    placeholder="Select a category"
                                    leftSection={<FileText size={16} className="text-muted-foreground" />}
                                    data={categoryOptions}
                                    radius="md"
                                    searchable
                                    allowDeselect={false}
                                    {...form.getInputProps('chart_id')}
                                />
                            )}

                                                        {isInventory && (
                                <Stack gap="md" style={invoice?.id ? { opacity: 0.7 } : undefined}>
                                    <Group justify="space-between" align="center">
                                        <Text size="sm" fw={500}>
                                            {type === 'purchase' ? 'Inventory Tank Allocation' : 'Inventory Source Tanks'}
                                        </Text>
                                        {invoice?.id && (
                                            <Text size="xs" c="orange" fw={500}>
                                                Tank allocations cannot be modified after creation
                                            </Text>
                                        )}
                                    </Group>
                                    {Object.keys(inventoryTanks).length === 0 ? (
                                        <Select radius="md"
                                            label={type === 'purchase' ? "Select Tank" : "Select Source Tank"}
                                            placeholder={type === 'purchase' ? "Choose a tank for this inventory" : "Choose tanks to sell from"}
                                            leftSection={<Cylinder size={16} className="text-muted-foreground" />}
                                            data={tanks.data
                                                .filter(tank => {
                                                    if (type === 'purchase') {
                                                        // For purchases, show tanks with available capacity
                                                        const availableCapacity = tank.capacity_service - tank.current_volume
                                                        return availableCapacity > 0
                                                    } else {
                                                        // For sales, show tanks with inventory
                                                        return tank.current_volume > 0
                                                    }
                                                })
                                                .map(tank => ({
                                                    value: tank.id || '',
                                                    label: `${tank.number} - ${tank.location} (${tank.current_volume.toLocaleString()} MT${tank.current_cargo ? ` - ${tank.current_cargo}` : ''})`
                                                }))}
                                            onChange={(value) => {
                                                if (value) {
                                                    const defaultVolume = type === 'purchase' ? form.values.amount : 0
                                                    setInventoryTanks({ [value]: defaultVolume })
                                                }
                                            }}
                                            disabled={!!invoice?.id}
                                        />
                                    ) : (
                                        <Stack gap="xs">
                                            {Object.entries(inventoryTanks).map(([tankId, volume]) => {
                                                const tank = tanks.data.find(t => t.id === tankId)
                                                const maxVolume = type === 'purchase'
                                                    ? (tank ? tank.capacity_service - tank.current_volume : 0)
                                                    : (tank?.current_volume || 0)
                                                const displayText = type === 'purchase' ? 'Available Capacity' : 'Available'
                                                return (
                                                    <Group key={tankId} justify="space-between">
                                                        <Stack gap={0}>
                                                            <Text size="sm">{tank?.number} - {tank?.location}</Text>
                                                            <Text size="xs" c="dimmed">
                                                                {displayText}: {maxVolume.toLocaleString()} MT
                                                                {tank?.current_cargo && ` (${tank.current_cargo})`}
                                                            </Text>
                                                        </Stack>
                                                        <Group gap="xs">
                                                            <NumberInput
                                                                value={volume}
                                                                onChange={(value) => {
                                                                    if (invoice?.id) return
                                                                    const numValue = Number(value) || 0
                                                                    setInventoryTanks(prev => ({
                                                                        ...prev,
                                                                        [tankId]: numValue
                                                                    }))
                                                                }}
                                                                suffix=" MT"
                                                                min={0}
                                                                size="xs"
                                                                style={{ width: 120 }}
                                                                disabled={!!invoice?.id}
                                                                readOnly={!!invoice?.id}
                                                                error={!invoice?.id && volume > maxVolume ? `Max: ${maxVolume.toLocaleString()} MT` : undefined}
                                                                clampBehavior="none"
                                                            />
                                                            {!invoice?.id && (
                                                                <Button
                                                                    size="xs"
                                                                    variant="outline"
                                                                    color="red"
                                                                    onClick={() => {
                                                                        const newTanks = { ...inventoryTanks }
                                                                        delete newTanks[tankId]
                                                                        setInventoryTanks(newTanks)
                                                                    }}
                                                                >
                                                                    Remove
                                                                </Button>
                                                            )}
                                                        </Group>
                                                    </Group>
                                                )
                                            })}
                                            {!invoice?.id && (
                                                <Select radius="md"
                                                    placeholder="Add another tank"
                                                    leftSection={<IconPlus size={14} />}
                                                    data={tanks.data
                                                        .filter(tank => {
                                                            // Don't show already selected tanks
                                                            if (Object.keys(inventoryTanks).includes(tank.id || '')) return false

                                                            if (type === 'purchase') {
                                                                const availableCapacity = tank.capacity_service - tank.current_volume
                                                                return availableCapacity > 0
                                                            } else {
                                                                return tank.current_volume > 0
                                                            }
                                                        })
                                                        .map(tank => ({
                                                            value: tank.id || '',
                                                            label: `${tank.number} - ${tank.location} (${tank.current_volume.toLocaleString()} MT${tank.current_cargo ? ` - ${tank.current_cargo}` : ''})`
                                                        }))}
                                                    onChange={(value) => {
                                                        if (value) {
                                                            setInventoryTanks(prev => ({
                                                                ...prev,
                                                                [value]: 0
                                                            }))
                                                        }
                                                    }}
                                                    size="xs"
                                                    clearable
                                                    searchable
                                                />
                                            )}
                                            {type === 'sale' && (
                                                <Group justify="space-between" mt="xs">
                                                    <Text size="sm" fw={500}>Total Volume:</Text>
                                                    <Text size="sm">
                                                        {Object.values(inventoryTanks).reduce((sum, vol) => sum + vol, 0).toLocaleString()} MT
                                                    </Text>
                                                </Group>
                                            )}
                                        </Stack>
                                    )}
                                    {inventoryError && (
                                        <Alert color="red" radius="md">
                                            <Group gap="xs">
                                                <IconAlertCircle size={16} />
                                                <Text size="sm">{inventoryError}</Text>
                                            </Group>
                                        </Alert>
                                    )}
                                </Stack>
                            )}
                            <NumberInput
                                label="Total Value"
                                placeholder="Enter total value"
                                thousandSeparator=","
                                prefix={'AED '}
                                radius="md"
                                {...form.getInputProps('amount')}
                            />
                        </Stack>
                    </Box>

                    <Box className="bg-white rounded-lg p-4" style={{ border: '1px solid var(--mantine-color-gray-2)' }}>
                        <Group gap="xs" mb="md">
                            <Folder size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Project & Tank Links</Text>
                        </Group>

                        <Stack gap="md">
                            <Stack gap="md">
                                <MultiSelect
                                    label="Related Projects"
                                    placeholder="Select projects"
                                    data={projects.data.map(p => ({
                                        value: p.id!,
                                        label: `${p.number} - ${p.name}`
                                    }))}
                                    value={selectedProjects}
                                    onChange={setSelectedProjects}
                                    searchable
                                    radius="md"
                                />

                                {selectedProjects.length > 0 && (
                                    <>
                                        <Table>
                                            <Table.Thead>
                                                <Table.Tr>
                                                    <Table.Th>Project</Table.Th>
                                                    <Table.Th>Amount</Table.Th>
                                                </Table.Tr>
                                            </Table.Thead>
                                            <Table.Tbody>
                                                {selectedProjects.map(projectId => {
                                                    const project = projects.data.find(p => p.id === projectId)
                                                    return (
                                                        <Table.Tr key={projectId}>
                                                            <Table.Td>{project?.number} - {project?.name}</Table.Td>
                                                            <Table.Td>
                                                                <NumberInput
                                                                    placeholder="Amount"
                                                                    value={projectAllocations[projectId] || 0}
                                                                    onChange={(value: number | string) => {
                                                                        setProjectAllocations(prev => ({
                                                                            ...prev,
                                                                            [projectId]: Number(value) || 0
                                                                        }))
                                                                        setAllocationError(null)
                                                                    }}
                                                                    min={0}
                                                                    max={form.values.amount}
                                                                    radius="md"
                                                                    size="xs"
                                                                />
                                                            </Table.Td>
                                                        </Table.Tr>
                                                    )
                                                })}
                                            </Table.Tbody>
                                            <Table.Tfoot>
                                                <Table.Tr>
                                                    <Table.Td>Total Allocated</Table.Td>
                                                    <Table.Td>
                                                        {currencyFormatter(currencyTypes.AED).format(
                                                            Object.values(projectAllocations)
                                                                .reduce((sum, amount) => sum + amount, 0)
                                                        )}
                                                    </Table.Td>
                                                </Table.Tr>
                                                <Table.Tr>
                                                    <Table.Td>Invoice Total</Table.Td>
                                                    <Table.Td>{currencyFormatter(currencyTypes.AED).format(form.values.amount)}</Table.Td>
                                                </Table.Tr>
                                            </Table.Tfoot>
                                        </Table>

                                        {allocationError && (
                                            <Alert color="red" icon={<IconAlertCircle size="1rem" />}>
                                                {allocationError}
                                            </Alert>
                                        )}
                                    </>
                                )}
                            </Stack>
                        </Stack>
                    </Box>

                    <Box className="bg-white rounded-lg p-4" style={{ border: '1px solid var(--mantine-color-gray-2)' }}>
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Invoice Document</Text>
                        </Group>

                        <Stack gap="md">
                            <FileInput
                                label="Invoice PDF"
                                placeholder="Click or drag to upload PDF"
                                accept="application/pdf"
                                radius="md"
                                leftSection={<IconUpload size="1.2rem" />}
                                value={invoiceFile}
                                onChange={setInvoiceFile}
                            />
                            {invoice?.has_file && (
                                <Button
                                    variant="outline"
                                    leftSection={<IconExternalLink size="1rem" />}
                                    onClick={() => {
                                        handleOpenInvoiceFile()
                                    }}
                                    color="indigo"
                                    radius="md"
                                >
                                    View Current Invoice
                                </Button>
                            )}
                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ invoice, invoiceId, type }: any) {

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const loading = type === 'sale' ? sales.loading : purchases.loading

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="invoice-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {invoice || invoiceId
                    ? `Update ${type.charAt(0).toUpperCase() + type.slice(1)}`
                    : `Create ${type.charAt(0).toUpperCase() + type.slice(1)}`
                }
            </Button>
        </Group>
    )
}

export default function InvoiceFormWithFooter({ invoiceId, invoice, type, close }: Props) {
    return {
        content: <InvoiceForm
            invoiceId={invoiceId}
            invoice={invoice}
            type={type}
            close={close}
        />,
        footer: <SubmitButton invoice={invoice} invoiceId={invoiceId} type={type} />
    }
}