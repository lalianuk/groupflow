import { AccountType, currencyTypes } from "@/lib/interface"
import { calculateAccountBalance } from "@/lib/utils"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import store from "@/redux/store"
import { dataStore } from '@/redux/dataSlice'
import { Flex, Text } from "@mantine/core"
import AccessDenied from "@/components/ui/noAccess"
import { useDrawer } from '@/components/portal/shell/drawerStack'
import DeleteTransaction from "@/components/portal/accounts/deleteTransaction"
import TransactionFormWithFooter from "@/components/portal/accounts/transactionForm"
import { TransferTransactionWithFooter } from "@/components/portal/accounts/transferTransaction"
import TransactionView from "@/components/portal/accounts/transactionView"
import AccountFormWithFooter from "@/components/portal/accounts/accountForm"
import { getAccountList, getTransactionList } from "@/lib/IO"
import AccountTable from "@/components/portal/accounts/accountTable"
import { LedgerMetadata, StatementMetadata } from "@prisma/client"
import { hasAreaEditAccess, hasEditAccess, hasViewAccess } from "@/lib/auth/authorization"
import Loading from "@/components/ui/loading"

export default function AccountTableView({type}: {type: AccountType}) {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const [activeAccount, setActiveAccount] = useState<string | undefined>(undefined)
    const [activeCurrency, setActiveCurrency] = useState<currencyTypes>(currencyTypes.AED)

    const canAccess = useMemo(() => hasViewAccess(type, activeAccount), [activeAccount, type])
    const canEdit = useMemo(() => hasEditAccess(type, activeAccount), [activeAccount, type])
    const canManageAccounts = useMemo(() => hasAreaEditAccess(type), [type])

    const fetching = useRef({
        names: false,
        transactions: false,
    })

    const accounts = useSelector((state: RootState) => state.data.accounts)
    const accountsMetadata = useSelector((state: RootState) => state.data.accountsMetadata)

    const availableAccounts = useMemo(() => {
        const data = Object.entries(accounts)
            .filter(([, accountData]) => accountData.type === type)
            .map(([accountId, accountData]) => ({
                value: accountId,
                label: accountData.display_name
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
        return data
    }, [accounts, type])

    const refreshAccounts = useCallback(async (newAccountId?: string) => {
        if (!canAccess) return
        if (fetching.current.names || accountsMetadata[type].didFetch) return
        fetching.current.names = true
        const data = await getAccountList(type)
        dispatch(dataStore.setAccountNames({ accounts: data, type }))
        if (newAccountId) {
            setActiveAccount(newAccountId)
        } else if (data.length > 0) {
            const sortedAccounts = [...data].sort((a, b) => a.display_name!.localeCompare(b.display_name!))
            setActiveAccount(sortedAccounts[0].id)
        }
        fetching.current.names = false
    }, [type, dispatch, accountsMetadata, canAccess])

    const refreshTransactions = useCallback(async () => {
        if (fetching.current.transactions) return
        if (!activeAccount) return

        fetching.current.transactions = true
        let activeAccountLocal = activeAccount
        const data = await getTransactionList(type, activeAccountLocal)
        if (data) {
            dispatch(dataStore.setAccountData({
                account: activeAccountLocal,
                data: calculateAccountBalance(data, activeAccountLocal, activeCurrency),
            }))
        }
        fetching.current.transactions = false
    }, [type, activeAccount, activeCurrency, dispatch])

    const add = () => {
        const { content, footer } = TransactionFormWithFooter({
            account: activeAccount!,
            refresh: refreshTransactions,
            type,
            currency: activeCurrency
        })
        pushDrawer({content, footer})
    }

    const edit = (id: string) => {
        const { content, footer } = TransactionFormWithFooter({
            transaction: accounts[activeAccount!]!.data?.find(t => t.id === id)!,
            account: activeAccount!,
            refresh: refreshTransactions,
            type,
            currency: activeCurrency
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        pushDrawer({
            content: <DeleteTransaction
                id={id}
                account={activeAccount!}
                refresh={refreshTransactions}
                close={() => closeDrawer(stack.length)}
                transaction={accounts[activeAccount!]!.data?.find(t => t.id === id)!}
                type={type}
                currency={activeCurrency}
                />
            }
        )
    }

    const transferTransaction = (id: string) => {
        const transaction = accounts[activeAccount!]!.data?.find(t => t.id === id)!
        const { content, footer } = TransferTransactionWithFooter({
            transaction,
            account: activeAccount!,
            type,
            currency: activeCurrency,
            refresh: refreshTransactions,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({ content, footer })
    }

    const view = (id: string) => {
        pushDrawer({
            content: <TransactionView
                id={id}
                activeAccount={activeAccount}
                data={accounts[activeAccount!]?.data || []}
                currency={activeCurrency}
                refresh={refreshTransactions}
                type={type}
            />
        })
    }

    const addAccount = async () => {
        const { content, footer } = AccountFormWithFooter({
            type,
            refresh: (accountId?: string) => {
                dispatch(dataStore.refreshAccountMetadata({ type }))
                refreshAccounts(accountId)
            },
        })
        pushDrawer({content, footer})
    }

    const editAccount = async () => {
        const accountData = accounts[activeAccount!]
        const existingAccount: LedgerMetadata | StatementMetadata = {
            id: activeAccount!,
            display_name: accountData.display_name,
            currency: accountData.currency,
            company_id: accountData.company_id,
            is_cash: (accountData as any).is_cash || false
        }

        const { content, footer } = AccountFormWithFooter({
            type,
            refresh: (accountId?: string) => {
                dispatch(dataStore.refreshAccountMetadata({ type }))
                refreshAccounts(accountId)
            },
            existingAccount
        })
        pushDrawer({content, footer})
    }

    useEffect(() => {
        if (fetching.current.names || fetching.current.transactions) return
        refreshAccounts()
    }, [refreshAccounts, fetching])

    useEffect(() => {
        return () => {
            const currentOptimisticUpdates = store.getState().data.optimisticUpdates
            if (currentOptimisticUpdates.hasReconciliationUpdates) {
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
        if (!activeAccount || !canAccess) return
        const currentData = accounts[activeAccount]
        if (currentData) {
            setActiveCurrency(currentData.currency)
            if (!currentData.didFetch) {
                refreshTransactions()
            }
        }
    }, [activeAccount, accounts, canAccess, refreshTransactions])

    useEffect(() => {
        if (!activeAccount) {
            const currentAccounts = store.getState().data.accounts
            const currentAvailableAccounts = Object.entries(currentAccounts)
                .filter(([, accountData]: [string, any]) => accountData.type === type)
            if (currentAvailableAccounts.length > 0) {
                setActiveAccount(currentAvailableAccounts[0][0])
            }
        }
    }, [activeAccount, type])

    if (!canAccess ) {
        return <AccessDenied />
    }

    if (!activeAccount || !accounts[activeAccount]?.didFetch) {
        return <Loading />
    }

    if (!activeAccount) {
        return (
            <Flex justify="center" align="center" style={{height: '100vh'}}>
                <Text>No accounts found</Text>
            </Flex>
        )
    }

    return (
        <AccountTable
            data={accounts[activeAccount]?.data || []}
            currency={activeCurrency}
            add={add}
            view={view}
            edit={edit}
            remove={remove}
            transferTransaction={transferTransaction}
            editAccount={editAccount}
            addAccount={addAccount}
            type={type}
            refreshTransactions={refreshTransactions}
            availableAccounts={availableAccounts}
            activeAccount={activeAccount}
            setActiveAccount={setActiveAccount}
            account={activeAccount}
            canEdit={canEdit}
            canManageAccounts={canManageAccounts}
        />
    )
}