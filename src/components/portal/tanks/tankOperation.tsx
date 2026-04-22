import { tankOperationStruct, tankStruct } from "@/lib/interface"
import { DateTimePicker } from "@mantine/dates"
import { useForm } from "@mantine/form"
import { useEffect, useRef, useState } from "react"
import { useSelector, useDispatch } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { IconAlertCircle } from "@tabler/icons-react"
import { getContactList, getTankList, updateTank, insertOperation } from "@/lib/IO"
import { Tank, TankOperation } from "@prisma/client"
import Loading from "@/components/ui/loading"
import {
    Box, Button, Group, NumberInput, Stack, Text,
    TextInput, Select, Checkbox, SegmentedControl, Alert
} from "@mantine/core"
import {
    Cylinder, Calendar, ArrowDownToLine, ArrowUpToLine, ArrowLeftRight, AlertCircle
} from 'lucide-react'

interface Props {
    tankId: string
    close: () => void
    operation: string
}

function TankOperationForm({ tankId, close, operation }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        tanks: false,
        contacts: false,
    })

    const tanks = useSelector((state: RootState) => state.data.tanks)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const tank = tanks.data.find(t => t.id === tankId)
    const otherTanks = tanks.data.filter(t => t.id !== tankId)

    const [transferType, setTransferType] = useState<'in' | 'out'>('in')
    const [overrideCargo, setOverrideCargo] = useState(false)
    const [isFutureOperation, setIsFutureOperation] = useState(false)
    const [transferError, setTransferError] = useState<string | null>(null)

    const form = useForm<tankOperationStruct>({
        initialValues: {
            id: '',
            start: Date.now(),
            end: Date.now(),
            operation,
            cargo: '',
            discharge_mt: 0,
            loss_mt: 0,
            cbm_mt: 0,
            start_tank_volume: tank?.current_volume || 0,
            end_tank_volume: tank?.current_volume || 0,
            source: '',
            destination: '',
            source_tank_id: '',
            destination_tank_id: '',
            is_historical: !isFutureOperation
        },
        validate: {
            start: (value) => {
                if (!value) return 'Start date is required'
                if (value >= Date.now()) return 'Start date cannot be in the future'
                return null
            },
            end: (value, values) => {
                if (!value) return 'End date is required'
                if (value < values.start) return 'End date must be after start date'
                return null
            },
            cargo: (value) => (value ? null : 'Cargo type is required'),
            cbm_mt: (value) => (value > 0 ? null : 'CBM/MT conversion rate is required'),
            discharge_mt: (value, values) => {
                if (value <= 0) return 'Discharge amount must be greater than 0'
                if (values.operation === 'discharge') {
                    const availableVolume = tank?.current_volume || 0
                    if (value > availableVolume) return 'Cannot discharge more than available volume'
                }
                return null
            },
            source: (value, values) => {
                if (values.operation === 'load' && !values.source_tank_id && !value) {
                    return 'Source is required for loading operations'
                }
                return null
            },
            destination: (value, values) => {
                if (values.operation === 'discharge' && !values.destination_tank_id && !value) {
                    return 'Destination is required for discharge operations'
                }
                return null
            },
            source_tank_id: (value, values) => {
                if (values.operation === 'transfer' && !value && transferType === 'in') {
                    return 'Source tank is required for transfers'
                }
                return null
            },
            destination_tank_id: (value, values) => {
                if (values.operation === 'transfer' && !value && transferType === 'out') {
                    return 'Destination tank is required for transfers'
                }
                if (value === tankId) return 'Cannot transfer to same tank'
                return null
            },
            loss_mt: (value, values) => {
                if (values.operation === 'discharge') return null
                if (value >= values.discharge_mt) return 'Loss cannot be greater than discharge amount'
                return null
            }
        }
    })

    useEffect(() => {
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
    }, [tanks, contacts, fetchingRef, dispatch])

    useEffect(() => {
        const isFutureOperation = new Date(form.values.start) > new Date()
        setIsFutureOperation(isFutureOperation)
    }, [form.values.start])

    useEffect(() => {
        const startVolume = tank?.current_volume || 0
        let endVolume = startVolume

        if (operation === 'load') {
            endVolume = startVolume + (form.values.discharge_mt - form.values.loss_mt)
        } else if (operation === 'discharge') {
            endVolume = startVolume - form.values.discharge_mt
        } else if (operation === 'transfer') {
            if (transferType === 'in') {
                endVolume = startVolume + (form.values.discharge_mt - form.values.loss_mt)
            } else {
                endVolume = startVolume - form.values.discharge_mt
            }
        }

        form.setFieldValue('start_tank_volume', startVolume)
        form.setFieldValue('end_tank_volume', endVolume)
        form.setFieldValue('is_historical', !isFutureOperation)
    }, [form, form.values.discharge_mt, form.values.loss_mt, operation, transferType, tank?.current_volume, isFutureOperation])

    useEffect(() => {
        if (operation === 'load') {
            if (form.values.start_tank_volume === 0 || (form.values.start_tank_volume > 0 && !overrideCargo)) {
                form.setFieldValue('cargo', tank?.current_cargo || '')
                form.setFieldValue('cbm_mt', tank?.current_cbm_mt || 0)
            }
        } else if (operation === 'discharge' && form.values.start_tank_volume > 0) {
            form.setFieldValue('cargo', tank?.current_cargo || '')
            form.setFieldValue('cbm_mt', tank?.current_cbm_mt || 0)
        }
    }, [form, operation, tank?.current_cargo, tank?.current_cbm_mt, form.values.start_tank_volume, overrideCargo])

    useEffect(() => {
        if (operation !== 'transfer') return

        setTransferError(null)
        dispatch(dataStore.enableTankOps())

        if (transferType === 'out') {
            if (!tank?.current_volume || tank.current_volume === 0) {
                form.setFieldValue('cargo', '')
                form.setFieldValue('cbm_mt', 0)
                dispatch(dataStore.disableTankOps())
                setTransferError('Tank is empty')
                return
            }

            form.setFieldValue('cargo', tank.current_cargo || '')
            form.setFieldValue('cbm_mt', tank.current_cbm_mt || 0)

            if (form.values.destination_tank_id) {
                const destinationTank = tanks.data.find(t => t.id === form.values.destination_tank_id)
                if (destinationTank && destinationTank.current_volume > 0) {
                    if (destinationTank.current_cargo?.trim().toLowerCase() !== tank.current_cargo?.trim().toLowerCase()) {
                        dispatch(dataStore.disableTankOps())
                        setTransferError('Destination tank holds different cargo')
                    }
                }
            }
        } else {
            if (!form.values.source_tank_id) return

            const sourceTank = tanks.data.find(t => t.id === form.values.source_tank_id)
            if (!sourceTank) return

            if (sourceTank.current_volume === 0) {
                dispatch(dataStore.disableTankOps())
                setTransferError('Source tank is empty')
                return
            }

            if (tank!.current_volume === 0) {
                form.setFieldValue('cargo', sourceTank.current_cargo || '')
                form.setFieldValue('cbm_mt', sourceTank.current_cbm_mt || 0)
            } else {
                if (sourceTank.current_cargo?.trim().toLowerCase() === tank!.current_cargo?.trim().toLowerCase()) {
                    form.setFieldValue('cargo', sourceTank.current_cargo!)
                    form.setFieldValue('cbm_mt', sourceTank.current_cbm_mt!)
                } else {
                    dispatch(dataStore.disableTankOps())
                    setTransferError('Tank has different cargo type than source tank')
                }
            }
        }
    }, [dispatch, form, operation, transferType, form.values.source_tank_id, form.values.destination_tank_id, tank, tanks.data])

    const handleSubmit = async (values: tankOperationStruct) => {
        if (!tank) return
        dispatch(dataStore.operationsLoading())

        let sourceTankId = values.source_tank_id || null
        let destinationTankId = values.destination_tank_id || null

        if (values.operation === 'transfer') {
            if (transferType === 'in') {
                destinationTankId = tank.id
            } else {
                sourceTankId = tank.id
            }
        }

        const operationData: TankOperation = {
            ...values,
            id: crypto.randomUUID(),
            source_tank_id: sourceTankId,
            destination_tank_id: destinationTankId,
            start: new Date(values.start),
            end: new Date(values.end),
            created_at: new Date(),
            updated_at: new Date()
        }
        await insertOperation(operationData)

        if (values.is_historical && values.operation === 'transfer') {
            try {
                const response = await fetch('/api/tank', {
                    method: 'POST',
                    credentials: 'include',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                        transfer: {
                            sourceTankId: sourceTankId,
                            destinationTankId: destinationTankId,
                            volume: values.discharge_mt
                        }
                    })
                })

                if (!response.ok) {
                    const error = await response.json()
                    throw new Error(error.error || 'Transfer failed')
                }
            } catch (error) {
                console.error('Transfer error:', error)
                dispatch(dataStore.operationsLoaded())
                alert(error instanceof Error ? error.message : 'Transfer failed')
                return
            }
        }

        dispatch(dataStore.refreshData())
        close()
        dispatch(dataStore.operationsLoaded())
    }

    if (!tank) return null

    if (!tanks.didFetch || Object.values(fetchingRef.current).some(value => value)) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Stack gap="xs">
                    <Group gap="xs">
                        <Text size="xl" fw={700}>
                            {'Tank '}
                            {tank.number}
                            {' '}
                            {isFutureOperation ? 'Planned ' : 'Historical '}
                            {`${operation.charAt(0).toUpperCase() + operation.slice(1)}ing`}
                        </Text>
                    </Group>
                    {operation === 'transfer' && (
                        <Text size="sm" c="dimmed">
                            Internal transfer between tanks (maintains FIFO inventory tracking)
                        </Text>
                    )}
                </Stack>
            </Box>

            <form id="tank-operation-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >

                        {form.values.operation === 'transfer' && (
                            <SegmentedControl
                                value={transferType}
                                onChange={(value) => setTransferType(value as 'in' | 'out')}
                                fullWidth
                                data={[
                                    { label: 'Transfer In', value: 'in' },
                                    { label: 'Transfer Out', value: 'out' }
                                ]}
                            />
                        )}

                        <Group gap="xs" mb="md">
                            <Calendar size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Operation Details</Text>
                        </Group>

                        <Stack gap="xs">
                            <Group grow>
                                <DateTimePicker
                                    radius='md'
                                    label="Start Date & Time"
                                    placeholder="Select date and time"
                                    leftSection={<Calendar size={16} />}
                                    value={new Date(form.values.start)}
                                    onChange={(date) => form.setFieldValue('start', date?.getTime() || Date.now())}
                                    valueFormat="DD MMM YYYY hh:mm A"
                                />
                                <DateTimePicker
                                    radius='md'
                                    label="End Date & Time"
                                    placeholder="Select date and time"
                                    leftSection={<Calendar size={16} />}
                                    value={new Date(form.values.end)}
                                    onChange={(date) => form.setFieldValue('end', date?.getTime() || Date.now())}
                                    valueFormat="DD MMM YYYY hh:mm A"
                                />
                            </Group>

                            {form.values.operation === 'load' && tank.current_volume > 0 && (
                                <Checkbox
                                    label="Override Cargo Type"
                                    checked={overrideCargo}
                                    onChange={(event) => setOverrideCargo(event.currentTarget.checked)}
                                />
                            )}

                            <TextInput radius='md'
                                label="Cargo Type"
                                placeholder="Enter cargo type"
                                disabled={
                                    form.values.operation !== 'load' || (
                                        form.values.operation === 'load' && tank.current_volume > 0 && !overrideCargo
                                    )
                                }
                                {...form.getInputProps('cargo')}
                            />

                            <NumberInput radius='md'
                                label="CBM to MT Conversion Rate"
                                placeholder="Enter conversion rate"
                                thousandSeparator=","
                                decimalScale={2}
                                disabled={
                                    form.values.operation !== 'load' || (
                                        form.values.operation === 'load' && tank.current_volume > 0 && !overrideCargo
                                    )
                                }
                                {...form.getInputProps('cbm_mt')}
                            />

                            {form.values.operation === 'transfer' ? (
                                <>
                                    {transferType === 'in' ? (
                                        <Select radius='md'
                                            label="Source Tank"
                                            placeholder="Select source tank"
                                            data={otherTanks.map(t => ({
                                                value: t.id!,
                                                label: `${t.number} (${contacts.data.find(c => c.id === t.contact_id)?.name})`
                                            }))}
                                            {...form.getInputProps('source_tank_id')}
                                        />
                                    ) : (
                                        <Select radius='md'
                                            label="Destination Tank"
                                            placeholder="Select destination tank"
                                            data={otherTanks.map(t => ({
                                                value: t.id!,
                                                label: `${t.number} (${contacts.data.find(c => c.id === t.contact_id)?.name})`
                                            }))}
                                            {...form.getInputProps('destination_tank_id')}
                                        />
                                    )}
                                    {transferError && (
                                        <Alert icon={<IconAlertCircle size="1rem" />} title="Error" color="red">
                                            {transferError}
                                        </Alert>
                                    )}
                                </>
                            ) : (
                                form.values.operation === 'load' ? (
                                    <TextInput radius='md'
                                        label="Source"
                                        placeholder="Enter source"
                                        {...form.getInputProps('source')}
                                    />
                                ) : (
                                    <TextInput radius='md'
                                        label="Destination"
                                        placeholder="Enter destination"
                                        {...form.getInputProps('destination')}
                                    />
                                )
                            )}
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Cylinder size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Quantities</Text>
                        </Group>

                        <Stack gap="xs">
                            <NumberInput
                                label={`Volume to ${form.values.operation === 'load' ? 'Load' : 'Discharge'} (MT)`}
                                placeholder="Enter volume in MT"
                                thousandSeparator=","
                                decimalScale={2}
                                {...form.getInputProps('discharge_mt')}
                            />

                            {(form.values.operation === 'load' || form.values.operation === 'transfer') ? (
                                <NumberInput radius='md'
                                    label="Loss Amount (MT)"
                                    placeholder="Enter loss amount"
                                    thousandSeparator=","
                                    decimalScale={2}
                                    {...form.getInputProps('loss_mt')}
                                />
                            ) : null}

                            {form.values.operation === 'load' && (
                                <LoadingStats
                                    tank={tank}
                                    start_tank_volume={form.values.start_tank_volume}
                                    discharge_mt={form.values.discharge_mt}
                                    loss_mt={form.values.loss_mt}
                                    end_tank_volume={form.values.end_tank_volume}
                                />
                            )}

                            {form.values.operation === 'discharge' && (
                                <DischargeStats
                                    tank={tank}
                                    start_tank_volume={form.values.start_tank_volume}
                                    discharge_mt={form.values.discharge_mt}
                                    end_tank_volume={form.values.end_tank_volume}
                                />
                            )}

                            {form.values.operation === 'transfer' && transferType === 'in' && (
                                <TransferInStats
                                    tank={tank}
                                    source_tank={tanks.data.find(t => t.id === form.values.source_tank_id)}
                                    start_tank_volume={form.values.start_tank_volume}
                                    transfer_mt={form.values.discharge_mt}
                                    end_tank_volume={form.values.end_tank_volume}
                                />
                            )}

                            {form.values.operation === 'transfer' && transferType === 'out' && (
                                <TransferOutStats
                                    tank={tank}
                                    destination_tank={tanks.data.find(t => t.id === form.values.destination_tank_id)}
                                    start_tank_volume={form.values.start_tank_volume}
                                    transfer_mt={form.values.discharge_mt}
                                    end_tank_volume={form.values.end_tank_volume}
                                />
                            )}

                        </Stack>
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function LoadingStats({
    tank, start_tank_volume, discharge_mt, loss_mt, end_tank_volume
}: {
    tank: tankStruct,
    start_tank_volume: number,
    discharge_mt: number,
    loss_mt: number,
    end_tank_volume: number
}) {
    const dispatch = useDispatch()
    const disableOps = useSelector((state: RootState) => state.data.tanks.disableOps)

    useEffect(() => {
        const estimatedEndCBM = tank.current_cbm_mt ? end_tank_volume / tank.current_cbm_mt : end_tank_volume / 0.69
        if (estimatedEndCBM > tank.capacity_service) {
            dispatch(dataStore.disableTankOps())
        } else {
            dispatch(dataStore.enableTankOps())
        }
    }, [end_tank_volume, dispatch, tank])

    return (
        <Stack gap={3}>
            <Group justify="space-between">
                <Text>Tank capacity</Text>
                <Text>{tank.capacity_service.toLocaleString()} CBM</Text>
            </Group>
            <Group justify="space-between">
                <Text>Available capacity</Text>
                <Text>
                    {(tank.capacity_service - (start_tank_volume / (tank.current_cbm_mt || 0.69))).toLocaleString()} CBM
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>Volume added</Text>
                <Text>
                    {(discharge_mt - loss_mt).toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{((discharge_mt - loss_mt) / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>New volume</Text>
                <Text>
                    {end_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(end_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>

            {disableOps && (
                <Group gap="xs" className="text-red-500">
                    <AlertCircle size={16} />
                    <Text size="sm">Warning: Operation exceeds operational capacity</Text>
                </Group>
            )}
        </Stack>
    )
}

function DischargeStats({
    tank, start_tank_volume, discharge_mt, end_tank_volume
}: {
    tank: tankStruct,
    start_tank_volume: number,
    discharge_mt: number,
    end_tank_volume: number
}) {
    const dispatch = useDispatch()
    const disableOps = useSelector((state: RootState) => state.data.tanks.disableOps)

    useEffect(() => {
        if (end_tank_volume < 0) {
            dispatch(dataStore.disableTankOps())
        } else {
            dispatch(dataStore.enableTankOps())
        }
    }, [end_tank_volume, dispatch])

    return (
        <Stack gap={3}>
            <Group justify="space-between">
                <Text>Tank capacity</Text>
                <Text>{tank.capacity_service.toLocaleString()} CBM</Text>
            </Group>
            <Group justify="space-between">
                <Text>Available to discharge</Text>
                <Text>
                    {start_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(start_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>Discharge amount</Text>
                <Text>
                    {discharge_mt.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(discharge_mt / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>New volume</Text>
                <Text>
                    {end_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(end_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>

            {disableOps && (
                <Group gap="xs" className="text-red-500">
                    <AlertCircle size={16} />
                    <Text size="sm">Warning: Operation exceeds available volume</Text>
                </Group>
            )}
        </Stack>
    )
}

function TransferInStats({
    tank, start_tank_volume, source_tank, transfer_mt, end_tank_volume
}: {
    tank: tankStruct,
    start_tank_volume: number,
    source_tank: tankStruct | undefined,
    transfer_mt: number,
    end_tank_volume: number
}) {
    const dispatch = useDispatch()
    const disableOps = useSelector((state: RootState) => state.data.tanks.disableOps)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const estimatedEndCBM = tank.current_cbm_mt ?
            end_tank_volume / tank.current_cbm_mt :
            end_tank_volume / 0.69
        if (estimatedEndCBM > tank.capacity_service) {
            setError('Warning: Operation exceeds operational capacity')
            dispatch(dataStore.disableTankOps())
        }
        else if (transfer_mt > (source_tank?.current_volume || 0)) {
            setError('Warning: Operation exceeds source volume')
            dispatch(dataStore.disableTankOps())
        } else {
            setError(null)
            dispatch(dataStore.enableTankOps())
        }
    }, [end_tank_volume, source_tank, transfer_mt, dispatch, tank])

    return (
        <Stack gap={3}>
            <Group justify="space-between">
                <Text>Tank capacity</Text>
                <Text>{tank.capacity_service.toLocaleString()} CBM</Text>
            </Group>
            <Group justify="space-between">
                <Text>Free volume</Text>
                <Text>
                    {(tank.capacity_service - (start_tank_volume / (tank.current_cbm_mt || 0.69))).toLocaleString()} CBM
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>Available to transfer from source</Text>
                <Text>
                    {source_tank?.current_volume.toLocaleString() || 0} MT
                    {source_tank?.current_cbm_mt && (
                        <Text span size="xs" c="dimmed">
                            {' '}(~{(source_tank.current_volume / source_tank.current_cbm_mt).toLocaleString()} CBM)
                        </Text>
                    )}
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>Transfer amount</Text>
                <Text>
                    {transfer_mt.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(transfer_mt / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>New volume</Text>
                <Text>
                    {end_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(end_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>

            {disableOps && (
                <Group gap="xs" className="text-red-500">
                    <AlertCircle size={16} />
                    <Text size="sm">{error}</Text>
                </Group>
            )}
        </Stack>
    )
}

function TransferOutStats({
    tank, start_tank_volume, transfer_mt, end_tank_volume, destination_tank
}: {
    tank: tankStruct,
    start_tank_volume: number,
    transfer_mt: number,
    end_tank_volume: number,
    destination_tank: tankStruct | undefined
}) {
    const dispatch = useDispatch()
    const disableOps = useSelector((state: RootState) => state.data.tanks.disableOps)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (!destination_tank) return
        if (end_tank_volume < 0) {
            setError('Warning: Operation exceeds available volume')
            dispatch(dataStore.disableTankOps())
        } else {
            const estimatedTransferCBM = destination_tank.current_cbm_mt ?
                transfer_mt / destination_tank.current_cbm_mt :
                transfer_mt / 0.69
            const availableCBM = destination_tank.capacity_service -
                (destination_tank.current_volume / (destination_tank.current_cbm_mt || 0.69))

            if (estimatedTransferCBM > availableCBM) {
                setError('Warning: Operation exceeds destination free volume')
                dispatch(dataStore.disableTankOps())
            } else {
                setError(null)
                dispatch(dataStore.enableTankOps())
            }
        }
    }, [end_tank_volume, destination_tank, transfer_mt, dispatch])

    return (
        <Stack gap={3}>
            <Group justify="space-between">
                <Text>Tank capacity</Text>
                <Text>{tank.capacity_service.toLocaleString()} CBM</Text>
            </Group>
            <Group justify="space-between">
                <Text>Available to transfer</Text>
                <Text>
                    {start_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(start_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>Destination free volume</Text>
                {destination_tank && (
                    <Text>
                        {(destination_tank.capacity_service -
                          (destination_tank.current_volume / (destination_tank.current_cbm_mt || 0.69))).toLocaleString()} CBM
                    </Text>
                )}
            </Group>
            <Group justify="space-between">
                <Text>Transfer amount</Text>
                <Text>
                    {transfer_mt.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(transfer_mt / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>
            <Group justify="space-between">
                <Text>New volume</Text>
                <Text>
                    {end_tank_volume.toLocaleString()} MT
                    <Text span size="xs" c="dimmed">
                        {' '}(~{(end_tank_volume / (tank.current_cbm_mt || 0.69)).toLocaleString()} CBM)
                    </Text>
                </Text>
            </Group>

            {disableOps && (
                <Group gap="xs" className="text-red-500">
                    <AlertCircle size={16} />
                    <Text size="sm">{error}</Text>
                </Group>
            )}
        </Stack>
    )
}
function SubmitButton({ operation }: { operation: string }) {

    const loading = useSelector((state: RootState) => state.data.tanks.loading)
    const disableOps = useSelector((state: RootState) => state.data.tanks.disableOps)
    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="tank-operation-form"
                radius="md"
                leftSection={
                    operation === 'load' ? <ArrowDownToLine size={16} /> :
                    operation === 'discharge' ? <ArrowUpToLine size={16} /> :
                    <ArrowLeftRight size={16} />
                }
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading || disableOps}
            >
                Add Operation
            </Button>
        </Group>
    )
}

const getStatus = (volume: number, capacity: number, values: tankOperationStruct, operation: string) => {
    if (volume === 0) return 'empty'
    if (volume === capacity) return 'filled'
    if (volume > 0 && volume < capacity) {
        const now = Date.now()
        if (values.start < now && values.end > now) {
            return operation
        }
        return 'partial'
    }
    return 'partial'
}

export default function TankOperationWithFooter(props: Props) {
    return {
        content: <TankOperationForm {...props} />,
        footer: <SubmitButton operation={props.operation} />
    }
}
