import { useSelector, useDispatch } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import classes from '@/styles/table.module.css'
import { currencyFormatter } from '@/lib/utils'
import { Th } from '@/components/ui/table'
import { IconSearch } from '@tabler/icons-react'
import Loading from '@/components/ui/loading'
import InvoiceReconcileView from './invoiceReconcileView'
import TransactionReconcileView from './transactionReconcileView'
import InvoiceReconcileForm from './invoiceReconcileForm'
import InvoiceUnreconcile from './invoiceUnreconcile'
import TransactionUnreconcile from './transactionUnreconcile'
import TransactionReconcileForm from './transactionReconcileForm'
import { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import store from '@/redux/store'
import {
    invoiceStruct, bankAccountStruct, ledgerStruct, currencyTypes
} from '@/lib/interface'
import {
    Table, Group, Text, Select, TextInput, rem, Stack, Paper, Pagination,
    Box, Flex, ScrollArea, Checkbox
} from '@mantine/core'
import {
    getInvoiceList, getChartOfAccountsList, getAccountList, getTransactionList
} from '@/lib/IO'

const formatter = currencyFormatter(currencyTypes.AED)

export default function ReconcileTable() {
    const dispatch = useDispatch()

    const [search, setSearch] = useState('')
    const [sortedData, setSortedData] = useState<(invoiceStruct | bankAccountStruct | ledgerStruct)[]>([])
    const [sortBy, setSortBy] = useState<string | null>(null)
    const [reverseSortDirection, setReverseSortDirection] = useState(false)
    const [itemsPerPage, setItemsPerPage] = useState(25)
    const [currentPage, setCurrentPage] = useState(1)

    const [activeTab, setActiveTab] = useState<'invoices' | 'transactions'>('invoices')
    const [invoiceType, setInvoiceType] = useState<'all' | 'sales' | 'purchases'>('sales')
    const [accountType, setAccountType] = useState<'statements' | 'ledgers'>('statements')
    const [selectedAccount, setSelectedAccount] = useState<string>('')
    const [reconcileStatus, setReconcileStatus] = useState<'all' | 'reconciled' | 'unreconciled'>('all')

    const [selectedItems, setSelectedItems] = useState<(invoiceStruct | bankAccountStruct | ledgerStruct)[]>([])
    const [showUnreconcileView, setShowUnreconcileView] = useState(false)

    const [loading, setLoading] = useState(false)
    const fetchingRef = useRef({
        sales: false,
        purchases: false,
        chart: false,
        accounts: false,
        transactions: false,
    })

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const accounts = useSelector((state: RootState) => state.data.accounts)
    const accountsMetadata = useSelector((state: RootState) => state.data.accountsMetadata)
    const chart = useSelector((state: RootState) => state.data.chart)

    useEffect(() => {
        setSelectedItems([])
        setShowUnreconcileView(false)
    }, [activeTab, invoiceType, accountType, selectedAccount, reconcileStatus])

    useEffect(() => {
        if (selectedItems.length > 0 && showUnreconcileView) {
            const allItemsReconciled = selectedItems.every(item => {
                if (activeTab === 'invoices') {
                    return !!(item as invoiceStruct).chart_id
                } else {
                    const transaction = item as bankAccountStruct | ledgerStruct
                    return !!transaction.chart_id || (
                        !!transaction.payment_allocations &&
                        Object.keys(transaction.payment_allocations as any).length > 0
                    )
                }
            })

            if (!allItemsReconciled) {
                const timeoutId = setTimeout(() => {
                    setShowUnreconcileView(false)
                }, 100)

                return () => clearTimeout(timeoutId)
            }
        }
    }, [selectedItems, showUnreconcileView, activeTab])

    useEffect(() => {
        setCurrentPage(1)
    }, [itemsPerPage, activeTab, invoiceType, accountType, selectedAccount, reconcileStatus])

    useEffect(() => {
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            setLoading(true)
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
                setLoading(false)
            })
        }
    }, [chart.didFetch, dispatch])

    useEffect(() => {
        return () => {
            const currentOptimisticUpdates = store.getState().data.optimisticUpdates
            if (currentOptimisticUpdates.hasReconciliationUpdates) {
                dispatch(dataStore.refreshSales())
                dispatch(dataStore.refreshPurchases())
                const currentAccounts = store.getState().data.accounts
                Object.keys(currentAccounts).forEach(accountId => {
                    const account = currentAccounts[accountId]
                    if (account && account.didFetch) {
                        dispatch(dataStore.refreshAccount({ account: accountId }))
                    }
                })
                dispatch(dataStore.clearOptimisticFlags())
            }
        }
    }, [dispatch])

    useEffect(() => {
        if (activeTab !== 'invoices') return

        setLoading(true)
        const promises: Promise<any>[] = []

        if ((invoiceType === 'all' || invoiceType === 'sales') && !sales.didFetch && !fetchingRef.current.sales) {
            fetchingRef.current.sales = true
            promises.push(
                getInvoiceList('sale').then((data) => {
                    dispatch(dataStore.setSales(data))
                    fetchingRef.current.sales = false
                })
            )
        }

        if ((invoiceType === 'all' || invoiceType === 'purchases') && !purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            promises.push(
                getInvoiceList('purchase').then((data) => {
                    dispatch(dataStore.setPurchases(data))
                    fetchingRef.current.purchases = false
                })
            )
        }

        if (promises.length === 0) {
            setLoading(false)
        } else {
            Promise.all(promises).then(() => setLoading(false))
        }
    }, [activeTab, invoiceType, sales.didFetch, purchases.didFetch, dispatch])

    useEffect(() => {
        if (activeTab !== 'transactions') return

        if (!accountsMetadata[accountType].didFetch && !fetchingRef.current.accounts) {
            fetchingRef.current.accounts = true
            setLoading(true)
            getAccountList(accountType).then(data => {
                dispatch(dataStore.setAccountNames({ accounts: data, type: accountType }))
                fetchingRef.current.accounts = false
                setLoading(false)
            })
        }
    }, [activeTab, accountType, accountsMetadata, dispatch])

    useEffect(() => {
        if (activeTab !== 'transactions' || !selectedAccount) return

        const currentAccounts = store.getState().data.accounts
        const account = currentAccounts[selectedAccount]

        if (!account || account.type !== accountType || account.didFetch) return

        if (!fetchingRef.current.transactions) {
            fetchingRef.current.transactions = true
            setLoading(true)
            getTransactionList(accountType, selectedAccount).then(data => {
                dispatch(dataStore.setAccountData({ account: selectedAccount, data: data }))
                fetchingRef.current.transactions = false
                setLoading(false)
            })
        }
    }, [activeTab, selectedAccount, accountType, dispatch])

    useEffect(() => {
        if (activeTab === 'invoices') {
            setSelectedAccount('')
            setInvoiceType('all')
        } else {
            const currentAccounts = store.getState().data.accounts
            const availableAccountsForType = Object.entries(currentAccounts)
                .filter(([_, account]) => account.type === accountType)

            if (availableAccountsForType.length > 0 && !selectedAccount) {
                setSelectedAccount(availableAccountsForType[0][0])
            } else if (availableAccountsForType.length > 0 && selectedAccount) {
                const currentAccount = currentAccounts[selectedAccount]
                if (!currentAccount || currentAccount.type !== accountType) {
                    setSelectedAccount(availableAccountsForType[0][0])
                }
            } else {
                setSelectedAccount('')
            }
        }
    }, [activeTab, accountType, selectedAccount])

    useEffect(() => {
        if (selectedItems.length === 0) return

        if (activeTab === 'invoices') {
            const allInvoices = [...sales.data, ...purchases.data]
            const updatedSelectedItems = selectedItems.map(selectedItem => {
                const updatedInvoice = allInvoices.find(invoice => invoice.id === selectedItem.id)
                return updatedInvoice || selectedItem
            }).filter(item => allInvoices.some(invoice => invoice.id === item.id))

            if (JSON.stringify(updatedSelectedItems) !== JSON.stringify(selectedItems)) {
                setSelectedItems(updatedSelectedItems)
            }
        } else {
            if (!selectedAccount) return

            const account = accounts[selectedAccount]
            if (!account?.data) return

            const updatedSelectedItems = selectedItems.map(selectedItem => {
                const updatedTransaction = account.data.find(transaction => transaction.id === selectedItem.id)
                return updatedTransaction || selectedItem
            }).filter(item => account.data.some(transaction => transaction.id === item.id))

            if (JSON.stringify(updatedSelectedItems) !== JSON.stringify(selectedItems)) {
                setSelectedItems(updatedSelectedItems)
            }
        }
    }, [activeTab, selectedAccount, sales.data, purchases.data, accounts, selectedItems])

    const availableAccounts = useMemo(() => {
        return Object.entries(accounts)
            .filter(([_, account]) => account.type === accountType)
            .map(([id, account]) => ({
                value: id,
                label: account.display_name || id
            }))
    }, [accounts, accountType])

    const filteredData = useMemo(() => {
        let data: (invoiceStruct | bankAccountStruct | ledgerStruct)[] = []

        if (activeTab === 'invoices') {
            const relevantInvoices = [...sales.data, ...purchases.data]
                .filter(invoice => !invoice.is_inventory)

            switch (invoiceType) {
                case 'all':
                    data = relevantInvoices
                    break
                case 'sales':
                    data = relevantInvoices.filter(invoice => invoice.type === 'sale')
                    break
                case 'purchases':
                    data = relevantInvoices.filter(invoice => invoice.type === 'purchase')
                    break
            }

            if (reconcileStatus === 'reconciled') {
                data = data.filter(item => (item as invoiceStruct).chart_id)
            } else if (reconcileStatus === 'unreconciled') {
                data = data.filter(item => !(item as invoiceStruct).chart_id)
            }
        } else {
            if (!selectedAccount) return []

            const account = accounts[selectedAccount]
            if (!account || account.type !== accountType) return []

            data = account.data as (ledgerStruct | bankAccountStruct)[]

            if (accountType === 'ledgers') {
                data = data.filter((t: any) => !t.employee_id)
            }

            if (reconcileStatus === 'reconciled') {
                data = data.filter((transaction) =>
                    transaction.chart_id || (transaction as any).payment_allocations
                )
            } else if (reconcileStatus === 'unreconciled') {
                data = data.filter(transaction =>
                    !transaction.chart_id && !(transaction as any).payment_allocations
                )
            }
        }

        return data
    }, [activeTab, invoiceType, accountType, selectedAccount, reconcileStatus, sales.data, purchases.data, accounts])

    useEffect(() => {
        setSortedData(sortData(filteredData, { sortBy, reversed: reverseSortDirection, search }))
    }, [filteredData, sortBy, reverseSortDirection, search])

    const totalPages = Math.ceil(sortedData.length / itemsPerPage)
    const paginatedData = sortedData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    useEffect(() => {
        if (paginatedData.length > 0 && selectedItems.length === 0) {
            setSelectedItems([paginatedData[0]])
        }
    }, [paginatedData, selectedItems.length])

        const selectSingleItem = (item: invoiceStruct | bankAccountStruct | ledgerStruct) => {
        setSelectedItems([item])
        setShowUnreconcileView(false)
    }

    const toggleItemSelection = (item: invoiceStruct | bankAccountStruct | ledgerStruct) => {
        const isItemReconciled = activeTab === 'invoices'
            ? !!(item as invoiceStruct).chart_id
            : !!(item as bankAccountStruct | ledgerStruct).chart_id ||
              ((item as bankAccountStruct | ledgerStruct).payment_allocations &&
               Object.keys((item as bankAccountStruct | ledgerStruct).payment_allocations as any).length > 0)

        setSelectedItems(prevSelected => {
            const isCurrentlySelected = prevSelected.some(selected => selected.id === item.id)

            if (isCurrentlySelected) {
                return prevSelected.filter(selected => selected.id !== item.id)
            }

            if (prevSelected.length === 0) {
                return [item]
            }

            const firstSelectedReconciled = activeTab === 'invoices'
                ? !!(prevSelected[0] as invoiceStruct).chart_id
                : !!(prevSelected[0] as bankAccountStruct | ledgerStruct).chart_id ||
                  ((prevSelected[0] as bankAccountStruct | ledgerStruct).payment_allocations &&
                   Object.keys((prevSelected[0] as bankAccountStruct | ledgerStruct).payment_allocations as any).length > 0)

            if (firstSelectedReconciled === isItemReconciled) {
                return [...prevSelected, item]
            }

            return [item]
        })
        setShowUnreconcileView(false)
    }

    const selectAllItems = () => {
        if (selectedItems.length === paginatedData.length) {
            setSelectedItems([])
        } else {
            setSelectedItems([...paginatedData])
        }
        setShowUnreconcileView(false)
    }

    const remove = (items: (invoiceStruct | bankAccountStruct | ledgerStruct)[]) => {
        setSelectedItems(items)
        setShowUnreconcileView(true)
    }

    const hideUnreconcileView = () => {
        setShowUnreconcileView(false)
    }

    const setSorting = useCallback((field: string) => {
        const reversed = field === sortBy ? !reverseSortDirection : false
        setReverseSortDirection(reversed)
        setSortBy(field)
    }, [sortBy, reverseSortDirection])

    const handleSearchChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(event.currentTarget.value)
        setCurrentPage(1)
    }, [])

    const renderInvoiceRow = (invoice: invoiceStruct) => {
        const isReconciled = !!invoice.chart_id
        const isSelected = selectedItems.some(item => item.id === invoice.id)
        const statusColor = isReconciled ? 'green' : 'orange'

        return (
            <Table.Tr
                key={invoice.id}
                className={classes.row}
                onClick={() => selectSingleItem(invoice)}
                style={{
                    cursor: 'pointer',
                    borderRight: `4px solid var(--mantine-color-${statusColor}-5)`
                }}
            >
                <Table.Td onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                        checked={isSelected}
                        onChange={() => toggleItemSelection(invoice)}
                    />
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400}>{invoice.number}</Text>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} maw={250} truncate>{invoice.item}</Text>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                        {new Date(invoice.date).toISOString().split('T')[0]}
                    </Text>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                        {formatter.format(invoice.amount)}
                    </Text>
                </Table.Td>
            </Table.Tr>
        )
    }

    const renderTransactionRow = (transaction: ledgerStruct | bankAccountStruct) => {
        const isReconciled = !!transaction.chart_id
        const hasPaymentAllocations = transaction.payment_allocations &&
            Object.keys(transaction.payment_allocations as any).length > 0
        const isSelected = selectedItems.some(item => item.id === transaction.id)

        const statusColor = (isReconciled || hasPaymentAllocations) ? 'green' : 'orange'

        return (
            <Table.Tr
                key={transaction.id}
                className={classes.row}
                onClick={() => selectSingleItem(transaction)}
                style={{
                    cursor: 'pointer',
                    borderRight: `4px solid var(--mantine-color-${statusColor}-5)`
                }}
            >
                <Table.Td onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                        checked={isSelected}
                        onChange={() => toggleItemSelection(transaction)}
                    />
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                        {new Date(transaction.date).toISOString().split('T')[0]}
                    </Text>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} maw={200} truncate>
                        {transaction.description}
                    </Text>
                </Table.Td>
                <Table.Td>
                    <Text size='sm' fw={400} style={{ whiteSpace: 'nowrap' }}>
                        {formatter.format(transaction.amount)}
                    </Text>
                </Table.Td>
            </Table.Tr>
        )
    }

    const renderSidePanel = () => {
        if (selectedItems.length === 0) {
            return (
                <Box p='xl' style={{ textAlign: 'center' }}>
                    <Text size='lg' fw={500} c='dimmed'>
                        No data available
                    </Text>
                    <Text size='sm' c='dimmed' mt='xs'>
                        Select filters to view reconciliation data
                    </Text>
                </Box>
            )
        }

        if (showUnreconcileView) {
            return (
                <ScrollArea h='100%'>
                    <Box p='md'>
                        {activeTab === 'invoices' ? (
                            <InvoiceUnreconcile
                                invoices={selectedItems as invoiceStruct[]}
                                onClose={hideUnreconcileView}
                            />
                        ) : (
                            <TransactionUnreconcile
                                accountId={selectedAccount}
                                type={accountType}
                                transactions={selectedItems as (bankAccountStruct | ledgerStruct)[]}
                                onClose={hideUnreconcileView}
                            />
                        )}
                    </Box>
                </ScrollArea>
            )
        }

        const isReconciled = activeTab === 'invoices'
            ? selectedItems.some(item => !!(item as invoiceStruct).chart_id)
            : selectedItems.some(item => {
                const transaction = item as bankAccountStruct | ledgerStruct
                return !!transaction.chart_id ||
                       (transaction.payment_allocations && Object.keys(transaction.payment_allocations as any).length > 0)
              })

        if (isReconciled) {
            return (
                <ScrollArea h='100%'>
                    <Box p='md'>
                        {activeTab === 'invoices' ? (
                            <InvoiceReconcileView
                                invoiceIds={selectedItems.map(item => item.id)}
                                remove={remove}
                            />
                        ) : (
                            <TransactionReconcileView
                                accountId={selectedAccount}
                                transactionIds={selectedItems.map(item => item.id)}
                                remove={remove}
                            />
                        )}
                    </Box>
                </ScrollArea>
            )
        } else {
            return (
                <ScrollArea h='100%'>
                    <Box p='md'>
                        {activeTab === 'invoices' ? (
                            <InvoiceReconcileForm
                                invoices={selectedItems as invoiceStruct[]}
                            />
                        ) : (
                            <TransactionReconcileForm
                                transactions={selectedItems as (bankAccountStruct | ledgerStruct)[]}
                                accountId={selectedAccount}
                                type={accountType}
                            />
                        )}
                    </Box>
                </ScrollArea>
            )
        }
    }

    if (loading) {
        return <Loading />
    }

    if (!filteredData || filteredData.length === 0) {
        return (
            <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
                <Group justify='space-between'>
                    <Group>
                        <Select
                            data={[
                                { value: 'invoices', label: 'Invoices' },
                                { value: 'transactions', label: 'Transactions' }
                            ]}
                            value={activeTab}
                            onChange={(value) => setActiveTab(value as 'invoices' | 'transactions')}
                            label="Data Type"
                            radius='md'
                            allowDeselect={false}
                        />

                        {activeTab === 'invoices' ? (
                            <Select
                                data={[
                                    { value: 'all', label: 'All Invoices' },
                                    { value: 'sales', label: 'Sales' },
                                    { value: 'purchases', label: 'Purchases' }
                                ]}
                                value={invoiceType}
                                onChange={(value) => setInvoiceType(value as 'all' | 'sales' | 'purchases')}
                                label="Invoice Type"
                                radius='md'
                                allowDeselect={false}
                            />
                        ) : (
                            <>
                                <Select
                                    data={[
                                        { value: 'statements', label: 'Bank Statements' },
                                        { value: 'ledgers', label: 'Ledger Accounts' }
                                    ]}
                                    value={accountType}
                                    onChange={(value) => setAccountType(value as 'statements' | 'ledgers')}
                                    label="Account Type"
                                    radius='md'
                                    allowDeselect={false}
                                />
                                <Select
                                    data={availableAccounts}
                                    value={selectedAccount}
                                    onChange={(value) => setSelectedAccount(value || '')}
                                    label="Account"
                                    radius='md'
                                    allowDeselect={false}
                                    disabled={availableAccounts.length === 0}
                                    placeholder={availableAccounts.length === 0 ? 'No accounts available' : 'Select account'}
                                />
                            </>
                        )}

                        <Select
                            data={[
                                { value: 'all', label: 'All Items' },
                                { value: 'reconciled', label: 'Reconciled' },
                                { value: 'unreconciled', label: 'Unreconciled' }
                            ]}
                            value={reconcileStatus}
                            onChange={(value) => setReconcileStatus(value as 'all' | 'reconciled' | 'unreconciled')}
                            label="Status"
                            radius='md'
                            allowDeselect={false}
                        />
                    </Group>

                    <TextInput
                        placeholder="Search by any field"
                        leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                        value={search}
                        onChange={handleSearchChange}
                        radius='md'
                        label='Search'
                    />
                </Group>

                <Stack p='xl' maw={1200} mx='auto'>
                    <Text ta='center'>
                        {activeTab === 'transactions' && !selectedAccount
                            ? 'Please select an account to view transactions'
                            : 'No data found for the selected filters'
                        }
                    </Text>
                </Stack>
            </Stack>
        )
    }

    const rows = paginatedData.map((row) => (
        activeTab === 'invoices'
            ? renderInvoiceRow(row as invoiceStruct)
            : renderTransactionRow(row as ledgerStruct | bankAccountStruct)
    ))

    return (
        <Stack p='xl' miw={1000} mx='auto' mt='lg' w='95%'>
            <Group justify='space-between'>
                <Group>
                    <Select
                        data={[
                            { value: 'invoices', label: 'Invoices' },
                            { value: 'transactions', label: 'Transactions' }
                        ]}
                        value={activeTab}
                        onChange={(value) => setActiveTab(value as 'invoices' | 'transactions')}
                        label="Data Type"
                        radius='md'
                        allowDeselect={false}
                    />

                    {activeTab === 'invoices' ? (
                        <Select
                            data={[
                                { value: 'all', label: 'All Invoices' },
                                { value: 'sales', label: 'Sales' },
                                { value: 'purchases', label: 'Purchases' }
                            ]}
                            value={invoiceType}
                            onChange={(value) => setInvoiceType(value as 'all' | 'sales' | 'purchases')}
                            label="Invoice Type"
                            radius='md'
                            allowDeselect={false}
                        />
                    ) : (
                        <>
                            <Select
                                data={[
                                    { value: 'statements', label: 'Bank Statements' },
                                    { value: 'ledgers', label: 'Ledger Accounts' }
                                ]}
                                value={accountType}
                                onChange={(value) => setAccountType(value as 'statements' | 'ledgers')}
                                label="Account Type"
                                radius='md'
                                allowDeselect={false}
                            />
                            <Select
                                data={availableAccounts}
                                value={selectedAccount}
                                onChange={(value) => setSelectedAccount(value || '')}
                                label="Account"
                                radius='md'
                                allowDeselect={false}
                                disabled={availableAccounts.length === 0}
                                placeholder={availableAccounts.length === 0 ? 'No accounts available' : 'Select account'}
                            />
                        </>
                    )}

                    <Select
                        data={[
                            { value: 'all', label: 'All Items' },
                            { value: 'reconciled', label: 'Reconciled' },
                            { value: 'unreconciled', label: 'Unreconciled' }
                        ]}
                        value={reconcileStatus}
                        onChange={(value) => setReconcileStatus(value as 'all' | 'reconciled' | 'unreconciled')}
                        label="Status"
                        radius='md'
                        allowDeselect={false}
                    />
                </Group>

                <TextInput
                    placeholder="Search by any field"
                    leftSection={<IconSearch style={{ width: rem(16), height: rem(16) }} stroke={1.5} />}
                    value={search}
                    onChange={handleSearchChange}
                    radius='md'
                    label='Search'
                />
            </Group>

            <Flex gap='md' style={{ height: 'calc(100vh - 250px)' }}>
                <Box style={{ flex: '0 0 60%', transition: 'flex 0.2s ease' }}>
                    <Stack h='100%'>
                        <Paper withBorder radius='md' p='lg' style={{ flex: 1, overflow: 'hidden' }}>
                            <Table.ScrollContainer minWidth={500} type='native' h='100%'>
                                <Table
                                    horizontalSpacing='md'
                                    verticalSpacing='xs'
                                    miw={500}
                                    layout='auto'
                                >
                                    <Table.Thead>
                                        {activeTab === 'invoices' ? (
                                            <Table.Tr>
                                                <Table.Th w={50}>
                                                    <Checkbox
                                                        checked={selectedItems.length === paginatedData.length && paginatedData.length > 0}
                                                        indeterminate={selectedItems.length > 0 && selectedItems.length < paginatedData.length}
                                                        onChange={selectAllItems}
                                                    />
                                                </Table.Th>
                                                <Th
                                                    sorted={sortBy === 'number'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('number')}
                                                >
                                                    Invoice
                                                </Th>
                                                <Th
                                                    sorted={sortBy === 'description'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('description')}
                                                >
                                                    Description
                                                </Th>
                                                <Th
                                                    sorted={sortBy === 'date'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('date')}
                                                >
                                                    Date
                                                </Th>
                                                <Th
                                                    sorted={sortBy === 'amount'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('amount')}
                                                >
                                                    Amount
                                                </Th>
                                            </Table.Tr>
                                        ) : (
                                            <Table.Tr>
                                                <Table.Th w={50}>
                                                    <Checkbox
                                                        checked={selectedItems.length === paginatedData.length && paginatedData.length > 0}
                                                        indeterminate={selectedItems.length > 0 && selectedItems.length < paginatedData.length}
                                                        onChange={selectAllItems}
                                                    />
                                                </Table.Th>
                                                <Th
                                                    sorted={sortBy === 'date'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('date')}
                                                >
                                                    Date
                                                </Th>
                                                <Th
                                                    sorted={sortBy === 'description'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('description')}
                                                >
                                                    Description
                                                </Th>
                                                <Th
                                                    sorted={sortBy === 'amount'}
                                                    reversed={reverseSortDirection}
                                                    onSort={() => setSorting('amount')}
                                                >
                                                    Amount
                                                </Th>
                                            </Table.Tr>
                                        )}
                                    </Table.Thead>
                                    <Table.Tbody>
                                        {rows.length > 0 ? (
                                            rows
                                        ) : (
                                            <Table.Tr>
                                                <Table.Td colSpan={4}>
                                                    <Text fw={500} ta='center'>
                                                        Nothing found
                                                    </Text>
                                                </Table.Td>
                                            </Table.Tr>
                                        )}
                                    </Table.Tbody>
                                </Table>
                            </Table.ScrollContainer>
                        </Paper>

                        <Group justify='space-between'>
                            <Select radius='md' size='sm'
                                data={['25', '50', '100']}
                                value={itemsPerPage.toString()}
                                onChange={(value) => setItemsPerPage(Number(value))}
                                label='Items per page'
                                allowDeselect={false}
                            />
                            <Pagination color='indigo' size='sm' radius='md'
                                value={currentPage}
                                onChange={setCurrentPage}
                                total={totalPages}
                            />
                        </Group>
                    </Stack>
                </Box>

                <Box style={{ flex: '0 0 40%', minWidth: '400px' }}>
                    <Paper withBorder radius='md' h='100%'>
                        {renderSidePanel()}
                    </Paper>
                </Box>
            </Flex>
        </Stack>
    )
}

function filterData<T extends Record<string, any>>(data: T[], search: string) {
    const query = search.toLowerCase().trim()
    return data.filter((item) =>
        Object.keys(item).some((key) => {
            const value = item[key]
            if (typeof value === 'string') {
                return value.toLowerCase().includes(query)
            } else if (typeof value === 'number') {
                return value.toString().includes(query)
            }
            return false
        })
    )
}

function sortData<T extends Record<string, any>>(
    data: T[],
    payload: { sortBy: string | null, reversed: boolean, search: string }
) {
    const { sortBy } = payload

    if (!sortBy) {
        return filterData(data, payload.search)
    }

    return filterData(
        [...data].sort((a, b) => {
            const aValue = a[sortBy]
            const bValue = b[sortBy]

            if (typeof aValue === 'number' && typeof bValue === 'number') {
                return payload.reversed ? bValue - aValue : aValue - bValue
            } else if (typeof aValue === 'string' && typeof bValue === 'string') {
                return payload.reversed
                    ? bValue.localeCompare(aValue)
                    : aValue.localeCompare(bValue)
            }
            return 0
        }),
        payload.search
    )
}

