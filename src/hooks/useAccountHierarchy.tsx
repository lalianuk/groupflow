import { useMemo } from 'react'

type BaseAccount = {
    id: string
    code: string
    name: string
    description?: string | null
    parent_id?: string | null
    category?: string
    children?: BaseAccount[]
}

export function organizeAccountsHierarchically<T extends BaseAccount>(accounts: T[]): T[] {
    const accountMap = new Map<string, T>()
    const topLevelAccounts: T[] = []

    accounts.forEach(acc => {
        accountMap.set(acc.id, { ...acc, children: [] } as T)
    })

    accounts.forEach(account => {
        const mappedAccount = accountMap.get(account.id)!

        if (account.parent_id) {
            const parent = accountMap.get(account.parent_id)
            if (parent) {
                if (!parent.children) parent.children = []
                parent.children.push(mappedAccount)
            } else {
                topLevelAccounts.push(mappedAccount)
            }
        } else {
            topLevelAccounts.push(mappedAccount)
        }
    })

    const sortAccounts = (accounts: T[]) => {
        accounts.sort((a, b) => a.code.localeCompare(b.code))
        accounts.forEach(acc => {
            if (acc.children && acc.children.length > 0) {
                sortAccounts(acc.children as T[])
            }
        })
    }

    sortAccounts(topLevelAccounts)
    return topLevelAccounts
}

export function filterAccountsBySearch<T extends BaseAccount>(
    accounts: T[],
    searchQuery: string
): T[] {
    if (!searchQuery.trim()) return accounts

    const query = searchQuery.toLowerCase().trim()

    return accounts.filter((account) => {
        return Object.keys(account).some((key) => {
            const value = account[key as keyof T]
            if (typeof value === 'string') {
                return value.toLowerCase().includes(query)
            }
            return false
        })
    })
}

export function filterAccountsByCategory<T extends BaseAccount & { category: string }>(
    accounts: T[],
    categoryFilter: string
): T[] {
    if (categoryFilter === 'all') return accounts

    const plCategories = ['revenue', 'expense']
    const bsCategories = ['asset', 'liability', 'equity']

    return accounts.filter((account) => {
        switch (categoryFilter) {
            case 'pl':
                return plCategories.includes(account.category)
            case 'bs':
                return bsCategories.includes(account.category)
            default:
                return account.category === categoryFilter
        }
    })
}

export function organizeAccountsByStatement<T extends BaseAccount & { category: string }>(
    accounts: T[]
) {
    const balanceSheetCategories = ['asset', 'liability', 'equity']
    const profitLossCategories = ['revenue', 'expense']

    const balanceSheet = balanceSheetCategories.map(category => ({
        name: category,
        accounts: accounts.filter(acc => acc.category === category)
    })).filter(cat => cat.accounts.length > 0)

    const profitLoss = profitLossCategories.map(category => ({
        name: category,
        accounts: accounts.filter(acc => acc.category === category)
    })).filter(cat => cat.accounts.length > 0)

    return { balanceSheet, profitLoss }
}

export function useAccountHierarchy<T extends BaseAccount>(
    accounts: T[],
    searchQuery: string = '',
    categoryFilter: string = 'all'
) {
    return useMemo(() => {
        let filtered = filterAccountsBySearch(accounts, searchQuery)

        if ('category' in accounts[0] && categoryFilter !== 'all') {
            filtered = filterAccountsByCategory(
                filtered as (T & { category: string })[],
                categoryFilter
            ) as T[]
        }

        const organized = organizeAccountsHierarchically(filtered)

        let organizedByStatement = null
        if ('category' in accounts[0]) {
            organizedByStatement = organizeAccountsByStatement(
                organized as (T & { category: string })[]
            )
        }

        return {
            organized,
            organizedByStatement,
            hasResults: organized.length > 0
        }
    }, [accounts, searchQuery, categoryFilter])
}