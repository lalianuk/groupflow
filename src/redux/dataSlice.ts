import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { ChartOfAccounts, LedgerMetadata, StatementMetadata, User } from '@prisma/client'
import {
    companyStruct, contactStruct, projectStruct, bankAccountStruct, currencyTypes,
    tankStruct, ledgerStruct, invoiceStruct, tankOperationStruct, paymentStruct,
    employeeStruct, payrollStruct, AccountType,
    balanceSheetDataStruct,
    plDataStruct
} from '@/lib/interface'

interface DataState {

    projects: {
        data: projectStruct[]
        didFetch: boolean
        loading: boolean
    }
    contacts: {
        data: contactStruct[]
        didFetch: boolean
        loading: boolean
    }
    companies: {
        data: companyStruct[]
        didFetch: boolean
        loading: boolean
    },
    users: {
        data: User[]
        didFetch: boolean
        loading: boolean
    },
    sales: {
        data: invoiceStruct[]
        didFetch: boolean
        loading: boolean
    },
    purchases: {
        data: invoiceStruct[]
        didFetch: boolean
        loading: boolean
    },
    payments: {
        data: paymentStruct[]
        didFetch: boolean
        loading: boolean
    },
    tanks: {
        data: tankStruct[]
        didFetch: boolean
        loading: boolean
        disableOps: boolean
    },
    operations: {
        data: tankOperationStruct[]
        didFetch: boolean
        loading: boolean
    },
    employees: {
        data: employeeStruct[]
        didFetch: boolean
        loading: boolean
    },
    payrolls: {
        data: payrollStruct[]
        didFetch: boolean
        loading: boolean
    },
    accounts: {
        [accountId: string]: {
            currency: currencyTypes
            display_name: string
            type: AccountType
            data: bankAccountStruct[] | ledgerStruct[]
            didFetch: boolean
            company_id: string
            is_cash: boolean
        }
    },
    accountsMetadata: {
        statements: { data: StatementMetadata[], didFetch: boolean }
        ledgers: { data: LedgerMetadata[], didFetch: boolean }
        emp_ledgers: { data: LedgerMetadata[], didFetch: boolean }
    },
    chart: {
        data: ChartOfAccounts[]
        didFetch: boolean
        loading: boolean
    },
    optimisticUpdates: {
        hasReconciliationUpdates: boolean
        lastUpdateTimestamp: number
    },
    balanceSheet: {
        [period: string]: { // [start:end] for custom, type name for other.
            data: balanceSheetDataStruct[]
            didFetch: boolean
            loading: boolean
        }
    },
    profitLoss: {
        [period: string]: {
            data: plDataStruct[]
            didFetch: boolean
            loading: boolean
        }
    }
}

const initialState: DataState = {
    projects: {
        data: [],
        didFetch: false,
        loading: false
    },
    contacts: {
        data: [],
        didFetch: false,
        loading: false
    },
    companies: {
        data: [],
        didFetch: false,
        loading: false
    },
    users: {
        data: [],
        didFetch: false,
        loading: false
    },
    sales: {
        data: [],
        didFetch: false,
        loading: false
    },
    purchases: {
        data: [],
        didFetch: false,
        loading: false
    },
    payments: {
        data: [],
        didFetch: false,
        loading: false
    },
    tanks: {
        data: [],
        didFetch: false,
        loading: false,
        disableOps: false
    },
    operations: {
        data: [],
        didFetch: false,
        loading: false
    },
    employees: {
        data: [],
        didFetch: false,
        loading: false
    },
    payrolls: {
        data: [],
        didFetch: false,
        loading: false
    },
    accounts: {},
    accountsMetadata: {
        statements: { data: [], didFetch: false },
        ledgers: { data: [], didFetch: false },
        emp_ledgers: { data: [], didFetch: false }
    },
    chart: {
        data: [],
        didFetch: false,
        loading: false
    },
    optimisticUpdates: {
        hasReconciliationUpdates: false,
        lastUpdateTimestamp: 0
    },
    balanceSheet: {},
    profitLoss: {}
}

const dataSlice = createSlice({
    name: 'data',
    initialState,
    reducers: {
        paymentsLoading: (state) => {state.payments.loading = true},
        paymentsLoaded: (state) => {state.payments.loading = false},
        salesLoading: (state) => {state.sales.loading = true},
        salesLoaded: (state) => {state.sales.loading = false},
        purchasesLoading: (state) => {state.purchases.loading = true},
        purchasesLoaded: (state) => {state.purchases.loading = false},
        contactsLoading: (state) => {state.contacts.loading = true},
        contactsLoaded: (state) => {state.contacts.loading = false},
        companiesLoading: (state) => {state.companies.loading = true},
        companiesLoaded: (state) => {state.companies.loading = false},
        projectsLoading: (state) => {state.projects.loading = true},
        projectsLoaded: (state) => {state.projects.loading = false},
        usersLoading: (state) => {state.users.loading = true},
        usersLoaded: (state) => {state.users.loading = false},
        tanksLoading: (state) => {state.tanks.loading = true},
        tanksLoaded: (state) => {state.tanks.loading = false},
        disableTankOps: (state) => {state.tanks.disableOps = true},
        enableTankOps: (state) => {state.tanks.disableOps = false},
        operationsLoading: (state) => {state.operations.loading = true},
        operationsLoaded: (state) => {state.operations.loading = false},
        employeesLoading: (state) => {state.employees.loading = true},
        employeesLoaded: (state) => {state.employees.loading = false},
        payrollsLoading: (state) => {state.payrolls.loading = true},
        payrollsLoaded: (state) => {state.payrolls.loading = false},
        chartLoading: (state) => {state.chart.loading = true},
        chartLoaded: (state) => {state.chart.loading = false},
        setProjects: (state, action: PayloadAction<projectStruct[]>) => {
            state.projects.data = action.payload
            state.projects.didFetch = true
        },
        setContacts: (state, action: PayloadAction<contactStruct[]>) => {
            state.contacts.data = action.payload
            state.contacts.didFetch = true
        },
        setCompanies: (state, action: PayloadAction<companyStruct[]>) => {
            state.companies.data = action.payload
            state.companies.didFetch = true
        },
        setUsers: (state, action: PayloadAction<User[]>) => {
            state.users.data = action.payload
            state.users.didFetch = true
        },
        setSales: (state, action: PayloadAction<invoiceStruct[]>) => {
            state.sales.data = action.payload
            state.sales.didFetch = true
        },
        setPurchases: (state, action: PayloadAction<invoiceStruct[]>) => {
            state.purchases.data = action.payload
            state.purchases.didFetch = true
        },
        setPayments: (state, action: PayloadAction<paymentStruct[]>) => {
            state.payments.data = action.payload
            state.payments.didFetch = true
        },
        setTanks: (state, action: PayloadAction<tankStruct[]>) => {
            state.tanks.data = action.payload
            state.tanks.didFetch = true
        },
        setOperations: (state, action: PayloadAction<tankOperationStruct[]>) => {
            state.operations.data = action.payload
            state.operations.didFetch = true
        },
        setEmployees: (state, action: PayloadAction<employeeStruct[]>) => {
            state.employees.data = action.payload
            state.employees.didFetch = true
        },
        setPayrolls: (state, action: PayloadAction<payrollStruct[]>) => {
            state.payrolls.data = action.payload
            state.payrolls.didFetch = true
        },
        setChartOfAccounts: (state, action: PayloadAction<ChartOfAccounts[]>) => {
            state.chart.data = action.payload
            state.chart.didFetch = true
        },
        setBalanceSheet: (state, action: PayloadAction<{
            data: balanceSheetDataStruct[]
            index: string
        }>) => {
            const { data, index } = action.payload
            state.balanceSheet[index] = {
                data,
                didFetch: true,
                loading: false
            }
        },
        setProfitLoss: (state, action: PayloadAction<{
            data: plDataStruct[]
            index: string
        }>) => {
            const { data, index } = action.payload
            state.profitLoss[index] = {
                data,
                didFetch: true,
                loading: false
            }
        },
        refreshData: (state) => {
            state.projects.data = []
            state.projects.didFetch = false
            state.contacts.data = []
            state.contacts.didFetch = false
            state.companies.data = []
            state.companies.didFetch = false
            state.users.data = []
            state.users.didFetch = false
            state.sales.data = []
            state.sales.didFetch = false
            state.purchases.data = []
            state.purchases.didFetch = false
            state.payments.data = []
            state.payments.didFetch = false
            state.tanks.data = []
            state.tanks.didFetch = false
            state.operations.data = []
            state.operations.didFetch = false
            state.employees.data = []
            state.employees.didFetch = false
            state.payrolls.data = []
            state.payrolls.didFetch = false
            state.accounts = {}
            state.accountsMetadata = {
                statements: { data: [], didFetch: false },
                ledgers: { data: [], didFetch: false },
                emp_ledgers: { data: [], didFetch: false }
            }
            state.chart.data = []
            state.chart.didFetch = false
            state.balanceSheet = {}
            state.profitLoss = {}
        },

        setAccountNames: (state, action: PayloadAction<{
            accounts: StatementMetadata[] | LedgerMetadata[]
            type: AccountType
        }>) => {
            const { accounts, type } = action.payload
            if (type === 'statements') {
                state.accountsMetadata.statements = { data: accounts as StatementMetadata[], didFetch: true }
            } else if (type === 'ledgers') {
                state.accountsMetadata.ledgers = { data: accounts as LedgerMetadata[], didFetch: true }
            } else if (type === 'emp_ledgers') {
                state.accountsMetadata.emp_ledgers = { data: accounts as LedgerMetadata[], didFetch: true }
            }
            for (const account of accounts) {
                state.accounts[account.id] = {
                    data: [],
                    didFetch: false,
                    currency: account.currency as currencyTypes,
                    display_name: account.display_name || 'Unnamed Account',
                    type: type,
                    company_id: account.company_id || '',
                    is_cash: (account as LedgerMetadata).is_cash || false
                }
            }
        },
        setAccountData: (state, action: PayloadAction<{
            account: string
            data: bankAccountStruct[] | ledgerStruct[]
        }>) => {
            const { account, data } = action.payload
            state.accounts[account].data = data
            state.accounts[account].didFetch = true
        },
        refreshAccount: (state, action: PayloadAction<{
            account: string
        }>) => {
            const { account } = action.payload
            state.accounts[account].didFetch = false
            state.accounts[account].data = []
        },
        refreshAccountMetadata: (state, action: PayloadAction<{
            type: AccountType
        }>) => {
            const { type } = action.payload
            if (type === 'statements') {
                state.accountsMetadata.statements.didFetch = false
            } else if (type === 'ledgers') {
                state.accountsMetadata.ledgers.didFetch = false
            } else if (type === 'emp_ledgers') {
                state.accountsMetadata.emp_ledgers.didFetch = false
            }
        },
        markOptimisticUpdate: (state) => {
            state.optimisticUpdates.hasReconciliationUpdates = true
            state.optimisticUpdates.lastUpdateTimestamp = Date.now()
        },
        clearOptimisticFlags: (state) => {
            state.optimisticUpdates.hasReconciliationUpdates = false
            state.optimisticUpdates.lastUpdateTimestamp = 0
        },
        refreshSales: (state) => {
            state.sales.data = []
            state.sales.didFetch = false
        },
        refreshPurchases: (state) => {
            state.purchases.data = []
            state.purchases.didFetch = false
        },
        updateInvoiceReconciliation: (state, action: PayloadAction<{
            id: string[]
            chart_id: string | null
        }>) => {
            const { id, chart_id } = action.payload

            for (const itemId of id) {
                const invoices = state.sales.data.concat(state.purchases.data)
                const invoice = invoices.find(i => i.id === itemId)
                if (invoice) {
                    invoice.chart_id = chart_id
                }
            }
        },
        updateTransactionReconciliation: (state, action: PayloadAction<{
            accountId: string
            transactionId: string[]
            chart_id?: string | null
            payment_allocations?: any
        }>) => {
            const { accountId, transactionId, chart_id, payment_allocations } = action.payload
            const account = state.accounts[accountId]
            if (account?.data) {
                for (const id of transactionId) {
                    const transaction = account.data.find(t => t.id === id)
                    if (transaction) {
                        if (chart_id !== undefined) {
                            transaction.chart_id = chart_id
                        }
                        if (payment_allocations !== undefined) {
                            transaction.payment_allocations = payment_allocations
                        }
                    }
                }
            }
        }
    }
})

export const dataStore = dataSlice.actions
export default dataSlice.reducer