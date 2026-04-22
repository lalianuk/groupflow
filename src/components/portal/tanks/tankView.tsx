import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDrawer } from '../shell/drawerStack'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import ContactView from '../contact/contactView'
import CompanyView from '../companies/companyView'
import TankFormWithFooter from './tankForm'
import { dataStore } from '@/redux/dataSlice'
import OperationView from './operationView'
import TankOperationWithFooter from './tankOperation'
import { generateContactPDF } from '@/lib/pdfExport/contactPDF'
import { generateContactSOA } from '@/lib/pdfExport/contactSOA'
import { currencyFormatter } from '@/lib/utils'
import { IconSearch } from '@tabler/icons-react'
import { hasEditAccess } from '@/lib/auth/authorization'
import { Th } from '@/components/ui/table'
import Loading from '@/components/ui/loading'
import {
    tankOperationStruct, invoiceStruct, currencyTypes
} from '@/lib/interface'
import {
    Box, Text, Group, Stack, Table, Button, Badge, TextInput, rem
} from "@mantine/core"
import {
    Database, Calendar, Building2, CircleUser, Cylinder, ArrowRightLeft,
    ExternalLink, FileText, DollarSign, Container, ArrowUpDown,
    MapPin, Clock, ArrowDownToLine, ArrowUpToLine, Ban, CheckCircle
} from 'lucide-react'
import {
    getCompanyList, getContactList, getInvoiceList,
    getProjectList, getTankList, getOperationList, updateTank
} from '@/lib/IO'
import { Tank } from '@prisma/client'

const formatter = currencyFormatter(currencyTypes.AED)

export default function TankView({ tankId }: { tankId: string }) {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        tanks: false,
        contacts: false,
        companies: false,
        purchases: false,
        projects: false,
        operations: false,
    })

    const canEdit = useMemo(() => hasEditAccess('tanks'), [])

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const tanks = useSelector((state: RootState) => state.data.tanks)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const projects = useSelector((state: RootState) => state.data.projects)
    const operations = useSelector((state: RootState) => state.data.operations)

    const tank = useMemo(() => tanks.data.find(t => t.id === tankId), [tanks.data, tankId])

    const [sortedScheduled, setSortedScheduled] = useState<tankOperationStruct[]>([])
    const [sortedHistory, setSortedHistory] = useState<tankOperationStruct[]>([])
    const [scheduledSortBy, setScheduledSortBy] = useState<keyof tankOperationStruct>('start')
    const [historySortBy, setHistorySortBy] = useState<keyof tankOperationStruct>('start')
    const [scheduledReversed, setScheduledReversed] = useState(false)
    const [historyReversed, setHistoryReversed] = useState(true)
    const [searchScheduled, setSearchScheduled] = useState('')
    const [searchHistory, setSearchHistory] = useState('')

    const daysUntilContractEnd = tank?.contract_end
        ? Math.ceil((new Date(tank.contract_end).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
        : null

    const handleToggleActive = async () => {
        if (!tank) return
        const updatedTank: Tank = {
            ...tank,
            contract_start: new Date(tank.contract_start),
            contract_end: new Date(tank.contract_end),
            is_active: !tank.is_active
        }
        await updateTank(updatedTank)
        dispatch(dataStore.refreshData())
    }

    const filterData = useCallback((data: tankOperationStruct[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.cargo.toLowerCase().includes(query) ||
            item.operation.toLowerCase().includes(query) ||
            new Date(item.start).toISOString().includes(query)
        )
    }, [])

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
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
        if (!operations.didFetch && !fetchingRef.current.operations) {
            fetchingRef.current.operations = true
            getOperationList().then((data) => {
                dispatch(dataStore.setOperations(data))
                fetchingRef.current.operations = false
            })
        }
    }, [
        contacts.didFetch, companies.didFetch, tanks.didFetch, purchases.didFetch,
        projects.didFetch, operations.didFetch, fetchingRef, dispatch
    ])

    const sortData = useCallback((
        data: tankOperationStruct[],
        sortBy: keyof tankOperationStruct,
        reversed: boolean,
        search: string
    ) => {
        const sortedData = [...data]
        sortedData.sort((a, b) => {
            if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
                return reversed ?
                    (b[sortBy] as number) - (a[sortBy] as number) :
                    (a[sortBy] as number) - (b[sortBy] as number)
            }
            return reversed ?
                String(b[sortBy]).localeCompare(String(a[sortBy])) :
                String(a[sortBy]).localeCompare(String(b[sortBy]))
        })
        return filterData(sortedData, search)
    }, [filterData])

    useEffect(() => {
        if (operations.data && tank?.id) {
            const tankOperations = operations.data.filter(op =>
                (op.source_tank_id === tank.id || op.destination_tank_id === tank.id) &&
                !op.is_historical &&
                new Date(op.end) > new Date()
            )
            setSortedScheduled(
                sortData(tankOperations, scheduledSortBy, scheduledReversed, searchScheduled)
            )
        }
    }, [operations.data, tank?.id, scheduledSortBy, scheduledReversed, searchScheduled, sortData])

    useEffect(() => {
        if (operations.data && tank?.id) {
            // Filter operations for this tank (history = past operations)
            const tankOperations = operations.data.filter(op =>
                (op.source_tank_id === tank.id || op.destination_tank_id === tank.id) &&
                op.is_historical
            )
            setSortedHistory(
                sortData(tankOperations, historySortBy, historyReversed, searchHistory)
            )
        }
    }, [operations.data, tank?.id, historySortBy, historyReversed, searchHistory, sortData])

    const filterInvoiceData = useCallback((data: invoiceStruct[], search: string) => {
        const query = search.toLowerCase().trim()
        return data.filter((item) =>
            item.number.toLowerCase().includes(query) ||
            new Date(item.date).toISOString().includes(query) ||
            item.amount.toString().includes(query)
        )
    }, [])

    const sortInvoiceData = useCallback((
        data: invoiceStruct[],
        sortBy: keyof invoiceStruct,
        reversed: boolean,
        search: string
    ) => {
        const sortedData = [...data]
        sortedData.sort((a, b) => {
            if (sortBy === 'amount') {
                return reversed ? b.amount - a.amount : a.amount - b.amount
            }
            return reversed ?
                String(b[sortBy]).localeCompare(String(a[sortBy])) :
                String(a[sortBy]).localeCompare(String(b[sortBy]))
        })
        return filterInvoiceData(sortedData, search)
    }, [filterInvoiceData])

    if (!tank) return null

    const terminal = contacts.data.find(c => c.id === tank.contact_id)
    const company = companies.data.find(c => c.id === tank.company_id)

    const renderOperationsTable = (
        data: tankOperationStruct[],
        sortBy: keyof tankOperationStruct,
        reversed: boolean,
        onSort: (field: keyof tankOperationStruct) => void,
        search: string,
        setSearch: (value: string) => void
    ) => (
        <>
            <TextInput
                placeholder="Search operations..."
                leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                size="xs"
                mb="sm"
                radius="md"
            />
            <Box style={{ maxHeight: '300px', overflow: 'auto' }}>
                <Table stickyHeader stickyHeaderOffset={0}>
                    <Table.Thead>
                        <Table.Tr>
                            <Th
                                sorted={sortBy === 'start'}
                                reversed={reversed}
                                onSort={() => onSort('start')}
                            >
                                Date
                            </Th>
                            <Th
                                sorted={sortBy === 'operation'}
                                reversed={reversed}
                                onSort={() => onSort('operation')}
                            >
                                Operation
                            </Th>
                            <Th
                                sorted={sortBy === 'cargo'}
                                reversed={reversed}
                                onSort={() => onSort('cargo')}
                            >
                                Cargo
                            </Th>
                            <Th
                                sorted={sortBy === 'discharge_mt'}
                                reversed={reversed}
                                onSort={() => onSort('discharge_mt')}
                            >
                                Volume (MT)
                            </Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {data.map((op, index) => (
                            <Table.Tr key={index} onClick={() => {
                                pushDrawer({
                                    content: <OperationView operationId={op.id} operation={op} />
                                })
                            }} className="hover:bg-gray-50 cursor-pointer">
                                <Table.Td>
                                    <Group gap="xs">
                                        <ExternalLink size={14} className="text-gray-400" />
                                        <Text size='sm' style={{ whiteSpace: 'nowrap' }}>
                                            {new Date(op.start).toISOString().split('T')[0]}
                                        </Text>
                                    </Group>
                                </Table.Td>
                                <Table.Td>
                                    <Badge
                                        variant="outline"
                                        radius="md"
                                        color={
                                            op.operation === 'load' ? 'green' :
                                            op.operation === 'discharge' ? 'red' : 'blue'
                                        }
                                    >
                                        {op.operation}
                                    </Badge>
                                </Table.Td>
                                <Table.Td>{op.cargo}</Table.Td>
                                <Table.Td>
                                    <Text size='sm' style={{ whiteSpace: 'nowrap' }} ta='right'>
                                        {op.discharge_mt.toLocaleString()}
                                    </Text>
                                </Table.Td>
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            </Box>
        </>
    )

    if (!tanks.didFetch || Object.values(fetchingRef.current).some(value => value)) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        <Text size="xl" fw={700}>Tank {tank.number}</Text>
                        {!tank.is_active && (
                            <Badge variant="outline" color="red" radius="md">
                                Inactive
                            </Badge>
                        )}
                    </Group>
                    <Group gap="xs">
                        {canEdit && (
                            <>
                                <Button
                                    variant="subtle"
                                    color={tank.is_active ? "red" : "green"}
                                    radius="md"
                                    size="sm"
                                    leftSection={tank.is_active ? <Ban size={16} /> : <CheckCircle size={16} />}
                                    onClick={handleToggleActive}
                                >
                                    {tank.is_active ? 'Deactivate' : 'Activate'}
                                </Button>
                                <Button
                                    variant="subtle"
                                    color="gray"
                                    radius="md"
                                    size="sm"
                                    onClick={() => {
                                        const { content, footer } = TankFormWithFooter({
                                            close: () => closeDrawer(stack.length),
                                            tankId: tank.id
                                        })
                                        pushDrawer({content, footer})
                                    }}
                                >
                                    Edit
                                </Button>
                            </>
                        )}
                    </Group>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group justify="space-between" align="center" mb="md">
                    <Group gap="xs">
                        <Text size="lg" fw={600}>Tank Information</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color={tank.status === 'empty' || tank.status === 'inactive' ? 'red' :
                               tank.status === 'filled' ? 'green' :
                               tank.status === 'partial' ? 'yellow' : 'blue'}
                        radius="md"
                    >
                        {tank.status}
                    </Badge>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Database size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Capacity:</Text>
                        <Text size="sm">{tank.capacity_total.toLocaleString()} CBM</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Database size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Operational Capacity:</Text>
                        <Text size="sm">{tank.capacity_service.toLocaleString()} CBM</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Cylinder size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Type:</Text>
                        <Text size="sm">{tank.type.charAt(0).toUpperCase() + tank.type.slice(1)}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <MapPin size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Location:</Text>
                        <Text size="sm">{tank.location}</Text>
                    </Group>
                    {terminal &&
                        <Group gap="xs" align="center">
                            <CircleUser size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Terminal:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    pushDrawer({
                                        content: <ContactView contactId={terminal.id} />,
                                        exportOverview: () => generateContactPDF(terminal),
                                        exportSOA: () => generateContactSOA(terminal)
                                    })
                                }}
                            >
                                <Text size="sm">{terminal.name}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    }
                    {company &&
                        <Group gap="xs" align="center">
                            <Building2 size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Company:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => pushDrawer({
                                    content: <CompanyView companyId={company.id!} />
                                })}
                            >
                                <Text size="sm">{company.name}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    }
                </Stack>
            </Box>

            <Stack gap="md">
                <Button
                    variant="outline"
                    color="blue"
                    radius={6}
                    leftSection={<ArrowRightLeft size={16} />}
                    onClick={() => {
                        const { content, footer } = TankOperationWithFooter({
                            close: () => closeDrawer(stack.length),
                            tankId: tank.id!,
                            operation: 'transfer'
                        })
                        pushDrawer({content, footer})
                    }}
                    bg='white'
                    size="sm"
                    fullWidth
                    disabled={!canEdit || !tank.is_active}
                >
                    <Text size="sm" fw={500}>Transfer Cargo Between Tanks</Text>
                </Button>
                <Text size="xs" c="dimmed" ta="center">
                    Note: Load and discharge operations are managed through inventory invoices
                </Text>
            </Stack>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Text size="lg" fw={600}>Financial Information</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Cost per CBM:</Text>
                        <Text size="sm">
                            {formatter.format(tank.cost_per_cbm)}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Contract Value:</Text>
                        <Text size="sm">
                            {formatter.format(tank.cost_per_cbm * tank.capacity_total)}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Contract Start: </Text>
                        <Text size="sm">
                            {new Date(tank.contract_start).toISOString().split('T')[0]}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Contract End: </Text>
                        <Group gap="xs">
                            <Text size="sm" span>
                                {new Date(tank.contract_end).toISOString().split('T')[0]}
                            </Text>
                            {daysUntilContractEnd && daysUntilContractEnd < 15 && (
                                <Text size="sm" c="red" span>
                                    ({daysUntilContractEnd} days left)
                                </Text>
                            )}
                        </Group>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Text size="lg" fw={600}>Current Cargo</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Container size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Type:</Text>
                        <Text size="sm">{tank.current_cargo || 'Empty'}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Database size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Amount:</Text>
                        <Text size="sm">{tank.current_volume.toFixed(3)} MT</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <ArrowUpDown size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Volume:</Text>
                        <Text size="sm">~{formatter.format(tank.current_volume / tank.current_cbm_mt!).replace('AED', '')} CBM</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Calendar size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Scheduled Operations</Text>
                </Group>
                {sortedScheduled.length > 0 ? (
                    renderOperationsTable(
                        sortedScheduled,
                        scheduledSortBy,
                        scheduledReversed,
                        (field) => {
                            setScheduledSortBy(field)
                            setScheduledReversed(scheduledSortBy === field ? !scheduledReversed : false)
                        },
                        searchScheduled,
                        setSearchScheduled
                    )
                ) : (
                    <Text size="sm" c="dimmed" ta="center">No scheduled operations</Text>
                )}
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <ArrowRightLeft size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Operation History</Text>
                </Group>
                {sortedHistory.length > 0 ? (
                    renderOperationsTable(
                        sortedHistory,
                        historySortBy,
                        historyReversed,
                        (field) => {
                            setHistorySortBy(field)
                            setHistoryReversed(historySortBy === field ? !historyReversed : false)
                        },
                        searchHistory,
                        setSearchHistory
                    )
                ) : (
                    <Text size="sm" c="dimmed" ta="center">No operation history</Text>
                )}
            </Box>

            {tank.notes && (
                <Box
                    className="bg-white rounded-lg p-4"
                    style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                >
                    <Group gap="xs" mb="md">
                        <FileText size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Notes</Text>
                    </Group>
                    <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{tank.notes}</Text>
                </Box>
            )}
        </Stack>
    )
}
