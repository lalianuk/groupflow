import { useEffect, useRef, useState } from 'react'
import { tankOperationStruct, tankStruct } from '@/lib/interface'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { useDrawer } from '../shell/drawerStack'
import TankView from './tankView'
import Loading from '@/components/ui/loading'
import { Box, Text, Group, Stack, Badge, Divider } from "@mantine/core"
import { dataStore } from '@/redux/dataSlice'
import { getTankList, getOperationList } from '@/lib/IO'
import {
    Calendar, Clock, Container, Database, ArrowRightLeft,
    ExternalLink, Scale, ArrowUpDown, Droplets, ArrowRight,
    BarChart, ArrowDown, ArrowUp, Percent,
} from 'lucide-react'

const formatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3
})

const percentFormatter = new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
})

interface Props {
    operationId: string
    operation?: tankOperationStruct
}

export default function OperationView({ operationId, operation: initialOperation }: Props) {

    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const fetchingRef = useRef({
        tanks: false,
        operations: false,
    })

    const tanks = useSelector((state: RootState) => state.data.tanks)
    const operations = useSelector((state: RootState) => state.data.operations)

    const [operation, setOperation] = useState<tankOperationStruct | undefined>(initialOperation)
    const [sourceTank, setSourceTank] = useState<tankStruct | null>(null)
    const [destinationTank, setDestinationTank] = useState<tankStruct | null>(null)

    const volumeChange = operation ? operation.end_tank_volume - operation.start_tank_volume : 0
    const lossPercentage = operation ? (operation.loss_mt / operation.discharge_mt) * 100 : 0
    const operationDuration = operation ?
        (new Date(operation.end).getTime() - new Date(operation.start).getTime()) / (1000 * 60 * 60) : 0

    useEffect(() => {
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
        if (!operations.didFetch && !fetchingRef.current.operations) {
            fetchingRef.current.operations = true
            getOperationList().then((data) => {
                dispatch(dataStore.setOperations(data))
                fetchingRef.current.operations = false
            })
        }
    }, [tanks, operations, fetchingRef, dispatch])

    useEffect(() => {
        if (!operation && operations.data.length > 0) {
            const foundOp = operations.data.find(op => op.id === operationId)
            if (foundOp) {
                setOperation(foundOp)
            }
        }
    }, [operationId, operations.data, operation])

    useEffect(() => {
        if (operation) {
            if (operation.source_tank_id) {
                setSourceTank(tanks.data.find(t => t.id === operation.source_tank_id) || null)
            }
            if (operation.destination_tank_id) {
                setDestinationTank(tanks.data.find(t => t.id === operation.destination_tank_id) || null)
            }
        }
    }, [operation, tanks.data])

    if (!operation) return null

    const getOperationDescription = () => {
        switch (operation.operation) {
            case 'load':
                return 'Loading operation from external source to tank'
            case 'discharge':
                return 'Discharging operation from tank to external destination'
            case 'transfer':
                return 'Internal transfer between tanks'
            default:
                return 'Unknown operation type'
        }
    }

    const getOperationIcon = () => {
        switch (operation.operation) {
            case 'load':
                return <ArrowDown size={18} className="text-green-600" />
            case 'discharge':
                return <ArrowUp size={18} className="text-red-600" />
            case 'transfer':
                return <ArrowRightLeft size={18} className="text-blue-600" />
            default:
                return null
        }
    }

    if (!operations.didFetch || Object.values(fetchingRef.current).some(value => value)) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Group gap="xs">
                        {getOperationIcon()}
                        <Text size="xl" fw={700}>Tank Operation Details</Text>
                    </Group>
                    <Badge
                        variant="outline"
                        color={
                            operation.operation === 'load' ? 'green' :
                            operation.operation === 'discharge' ? 'red' : 'blue'
                        }
                        radius="md"
                        size="lg"
                    >
                        {operation.operation.toUpperCase()}
                    </Badge>
                </Group>
                <Text size="sm" c="dimmed" mt="xs">{getOperationDescription()}</Text>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Calendar size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Timing Information</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Start:</Text>
                        <Text size="sm">
                            {new Date(operation.start).toLocaleString()}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>End:</Text>
                        <Text size="sm">
                            {new Date(operation.end).toLocaleString()}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Clock size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Duration:</Text>
                        <Text size="sm">{formatter.format(operationDuration)} hours</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <Container size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Cargo Details</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Container size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Cargo Type:</Text>
                        <Text size="sm">{operation.cargo.charAt(0).toUpperCase() + operation.cargo.slice(1)}</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <ArrowUpDown size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>CBM/MT Ratio:</Text>
                        <Text size="sm">{formatter.format(operation.cbm_mt)}</Text>
                    </Group>
                    <Divider />
                    <Group gap="xs" align="center">
                        <Database size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Total Volume:</Text>
                        <Text size="sm">
                            {formatter.format(operation.discharge_mt)} MT
                            {operation.cbm_mt && (
                                <Text span size="xs" c="dimmed">
                                    {' '}(~{formatter.format(operation.discharge_mt / operation.cbm_mt)} CBM)
                                </Text>
                            )}
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Scale size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Loss Volume:</Text>
                        <Text size="sm" c={operation.loss_mt > 0 ? 'red' : 'inherit'}>
                            {formatter.format(operation.loss_mt)} CBM
                        </Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Percent size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Loss Percentage:</Text>
                        <Text size="sm" c={lossPercentage > 0 ? 'red' : 'inherit'}>
                            {percentFormatter.format(lossPercentage / 100)}
                        </Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <BarChart size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Volume Changes</Text>
                </Group>
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Droplets size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Start Volume:</Text>
                        <Text size="sm">{formatter.format(operation.start_tank_volume)} CBM</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <Droplets size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>End Volume:</Text>
                        <Text size="sm">{formatter.format(operation.end_tank_volume)} CBM</Text>
                    </Group>
                    <Group gap="xs" align="center">
                        <ArrowRight size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={120}>Net Change:</Text>
                        <Text
                            size="sm"
                            c={volumeChange > 0 ? 'green' : volumeChange < 0 ? 'red' : 'inherit'}
                        >
                            {volumeChange > 0 ? '+' : ''}{formatter.format(volumeChange)} CBM
                        </Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Group gap="xs" mb="md">
                    <ArrowRightLeft size={18} className="text-muted-foreground" />
                    <Text size="lg" fw={600}>Source & Destination</Text>
                </Group>
                <Stack gap="md">
                    {sourceTank ? (
                        <Group gap="xs" align="center">
                            <Database size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Source Tank:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => pushDrawer({
                                    content: <TankView tankId={sourceTank.id} />
                                })}
                            >
                                <Text size="sm">Tank {sourceTank.number}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    ) : operation.source && (
                        <Group gap="xs" align="center">
                            <Database size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Source:</Text>
                            <Text size="sm">{operation.source}</Text>
                        </Group>
                    )}

                    {destinationTank ? (
                        <Group gap="xs" align="center">
                            <Database size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Destination Tank:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => pushDrawer({
                                    content: <TankView tankId={destinationTank.id} />
                                })}
                            >
                                <Text size="sm">Tank {destinationTank.number}</Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    ) : operation.destination && (
                        <Group gap="xs" align="center">
                            <Database size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={120}>Destination:</Text>
                            <Text size="sm">{operation.destination}</Text>
                        </Group>
                    )}
                </Stack>
            </Box>
        </Stack>
    )
}