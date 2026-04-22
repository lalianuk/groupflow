import { bankAccountStruct, ledgerStruct, currencyTypes, AccountType } from '@/lib/interface'
import { Stack, Text, Group, Box, Badge, Button } from '@mantine/core'
import { Calendar, Receipt, DollarSign, FileText, ExternalLink } from 'lucide-react'
import { useDrawer } from '../shell/drawerStack'
import ProjectView from '../projects/projectView'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { useMemo, useRef } from 'react'
import { useEffect } from 'react'
import { dataStore } from '@/redux/dataSlice'
import TransactionFormWithFooter from './transactionForm'
import { hasEditAccess } from '@/lib/auth/authorization'
import { currencyFormatter } from '@/lib/utils'
import { getProjectList } from '@/lib/IO'
import Loading from '@/components/ui/loading'

interface Props {
    id: string
    data: bankAccountStruct[] | ledgerStruct[]
    currency: currencyTypes
    type: AccountType
    activeAccount?: string
    refresh: () => Promise<void>
}

export default function TransactionView({id, data, currency, activeAccount, refresh, type}: Props) {

    const { pushDrawer } = useDrawer()
    const dispatch = useDispatch()

    const fetchingRef = useRef({
        projects: false,
    })

    const projects = useSelector((state: RootState) => state.data.projects)
    const transaction = data.find(t => t.id === id)
    const canEdit = useMemo(() => hasEditAccess(
        type, activeAccount
    ), [type, activeAccount])

    useEffect(() => {
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
    }, [projects.didFetch, dispatch])

    if (!projects.didFetch || Object.values(fetchingRef.current).some(v => v)) {
        return <Loading />
    }
    if (!transaction) return null

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group justify="space-between" align="center">
                    <Text size="xl" fw={700}>Transaction Details</Text>
                    <Group gap="xs">
                        <Badge
                            variant="outline"
                            color={transaction.amount >= 0 ? 'green' : 'red'}
                            radius="md"
                        >
                            {transaction.amount >= 0 ? 'Credit' : 'Debit'}
                        </Badge>
                        {canEdit && (
                            <Button
                                variant="subtle"
                                color="gray"
                                radius="md"
                                size="sm"
                                onClick={() => {
                                    const { content, footer } = TransactionFormWithFooter({
                                        transaction,
                                        account: activeAccount!,
                                        refresh,
                                        type,
                                        currency
                                    })
                                    pushDrawer({ content, footer })
                                }}
                            >
                                Edit
                            </Button>
                        )}
                    </Group>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs" align="center">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={100}>Date:</Text>
                        <Text size="sm">
                            {new Date(transaction.date).toISOString().split('T')[0]}
                        </Text>
                    </Group>

                    <Group gap="xs" align="flex-start">
                        <Receipt size={16} className="text-muted-foreground mt-1" />
                        <Text size="sm" fw={500} w={100}>Description:</Text>
                        <Text size="sm" style={{ flex: 1 }}>
                            {transaction.description}
                        </Text>
                    </Group>

                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={100}>Amount:</Text>
                        <Text
                            size="sm"
                            c={transaction.amount >= 0 ? 'green' : 'red'}
                        >
                            {currencyFormatter(currency).format(transaction.amount)}
                        </Text>
                    </Group>

                    <Group gap="xs" align="center">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text size="sm" fw={500} w={100}>Balance after transaction:</Text>
                        <Text size="sm">
                            {currencyFormatter(currency).format(transaction.balance)}
                        </Text>
                    </Group>

                    {transaction.project_id && (
                        <Group gap="xs" align="center">
                            <FileText size={16} className="text-muted-foreground" />
                            <Text size="sm" fw={500} w={100}>Project:</Text>
                            <Group
                                gap="xs"
                                className="hover:bg-gray-50 cursor-pointer rounded"
                                onClick={() => {
                                    const project = projects.data.find(p => p.id === transaction.project_id)
                                    if (project) {
                                        pushDrawer({
                                            content: <ProjectView projectId={project.id} />
                                        })
                                    }
                                }}
                            >
                                <Text size="sm">
                                    {projects.data.find(p => p.id === transaction.project_id)?.number} - {projects.data.find(p => p.id === transaction.project_id)?.name}
                                </Text>
                                <ExternalLink size={14} className="text-gray-400" />
                            </Group>
                        </Group>
                    )}
                </Stack>
            </Box>
        </Stack>
    )
}