import {
    Statement, Ledger, Contact, Invoice, Company,
    Project, Tank, TankOperation, Payment, Employee, Payroll, PayrollEmployee, InventoryTransaction
} from "@prisma/client"
export interface bankAccountStruct extends Omit<Statement, 'date'> {
    balance: number
    date: number
}
export interface ledgerStruct extends Omit<Ledger, 'date'> {
    balance: number
    date: number
}
export interface contactStruct extends Contact {
    invoiced: number
    outstanding: number
    total_payments: number
    total_planned: number
}

export interface invoiceStruct extends Omit<
    Invoice, 'date' | 'due' | 'type' | 'project_allocations'
> {
    date: number
    due: number
    contact: string // display name
    status: invoiceStatusTypes
    type: 'sale' | 'purchase'
    project_allocations: { [projectId: string]: number }
    paid: number
    outstanding: number
}

export interface paymentStruct extends Omit<Payment, 'date' | 'type' | 'direction' | 'assignments'> {
    date: number
    invoiceNumber: string
    contact: string
    assignments: { [invoiceId: string]: number } | null
    direction: 'pay-in' | 'pay-out' | 'refund-in' | 'refund-out'
}

export interface companyStruct extends Omit<Company, 'bank_accounts' | 'license_expiry' | 'license_issue'> {
    bank_accounts: companyBankDetailStruct[]
    license_expiry: number
    license_issue: number
}

interface companyBankDetailStruct {
    bank_name: string
    iban: string
    currency: string
}

export interface projectStruct extends Omit<Project, 'start' | 'end' | 'type' | 'company_id'> {
    start: number
    end: number
    type: 'Purchase' | 'Sale' | 'Sale & Purchase'
    company: string, // id
    company_name: string
}

export interface tankStruct extends Omit<
    Tank, 'contract_start' | 'contract_end'
> {
    contract_start: number
    contract_end: number
}

export interface tankOperationStruct extends Omit<
    TankOperation, 'start' | 'end' | 'created_at' | 'updated_at'
> {
    start: number
    end: number
}

export interface inventoryTransactionStruct extends Omit<
    InventoryTransaction, 'created_at'
> {
    created_at: number
}

export interface dashboardExportStruct {
    bankAccounts: { [account: string]: bankAccountStruct[] }
    ledgerAccounts: { [account: string]: ledgerStruct[] }
    bankAccountMeta: { [account: string]: { display_name: string, currency: currencyTypes } }
    ledgerAccountMeta: { [account: string]: { display_name: string, currency: currencyTypes } }
    projects: projectStruct[]
    invoices: invoiceStruct[]
    payments: paymentStruct[]
}

export interface ImportTransaction {
    date: Date
    description: string
    amount: number
    isValid: boolean
    errors: string[]
}

export interface TransferData {
    sourceType: AccountType
    sourceAccount: string
    targetType: AccountType
    targetAccount: string
}
export type AccountType = 'statements' | 'ledgers' | 'emp_ledgers'

export interface employeeStruct extends Omit<Employee, 'join_date' | 'leave_date'> {
    join_date: number
    leave_date: number | null
    company: { id: string; name: string }
}

export interface payrollStruct extends Omit<Payroll, 'period_start' | 'period_end' | 'payment_date'> {
    period_start: number
    period_end: number
    payment_date: number
    period_description: string
    employees: PayrollEmployee[]
}

export enum currencyTypes {
    AED = 'AED',
    BGN = 'BGN',
    EUR = 'EUR',
    USD = 'USD'
}
export enum invoiceStatusTypes {
    partially_paid = 'Partial',
    paid = 'Paid',
    overdue = 'Overdue',
    pending = 'Pending',
    refund = 'Refunded',
    overpaid = 'Overpaid',
}

export const ACCESS_LEVELS = [
    { value: 'none', label: 'No Access' },
    { value: 'view', label: 'View' },
    { value: 'edit', label: 'Edit' }
]

export interface ReportPeriodSelection {
    type: 'last-6-months'
        | 'last-3-months'
        | 'last-4-quarters'
        | 'this-year'
        | 'last-2-years'
        | 'custom'
    customStart?: Date
    customEnd?: Date
}

export interface plDataStruct {
    revenue: {
        total: number
        accounts: Array<{
            id: string
            code: string
            name: string
            amount: number
            transactions: Array<{
                id: string
                date: Date
                description: string
                amount: number
                source: 'invoice' | 'ledger' | 'statement' | 'inventory'
                project_id?: string
                company_id?: string
            }>
        }>
    }
    expenses: {
        total: number
        cost_of_goods_sold: number
        accounts: Array<{
            id: string
            code: string
            name: string
            amount: number
            transactions: Array<{
                id: string
                date: Date
                description: string
                amount: number
                source: 'invoice' | 'ledger' | 'statement' | 'inventory'
                project_id?: string
                company_id?: string
            }>
        }>
    }
    net_profit: number
    period: {
        start: number
        end: number
    }
}

export interface balanceSheetDataStruct {
    assets: {
        total: number
        accounts: Array<{
            id: string
            code: string
            name: string
            amount: number
            transactions: Array<{
                id: string
                date: Date
                description: string
                amount: number
                source: 'invoice' | 'ledger' | 'statement' | 'inventory'
                project_id?: string
                company_id?: string
            }>
        }>
    }
    liabilities: {
        total: number
        accounts: Array<{
            id: string
            code: string
            name: string
            amount: number
            transactions: Array<{
                id: string
                date: Date
                description: string
                amount: number
                source: 'invoice' | 'ledger' | 'statement' | 'inventory'
                project_id?: string
                company_id?: string
            }>
        }>
    }
    equity: {
        total: number
        accounts: Array<{
            id: string
            code: string
            name: string
            amount: number
            transactions: Array<{
                id: string
                date: Date
                description: string
                amount: number
                source: 'invoice' | 'ledger' | 'statement' | 'inventory'
                project_id?: string
                company_id?: string
            }>
        }>
    }
    period: {
        start: number
        end: number
    }
}
