import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import store from "@/redux/store"
import { addBalance } from "@/redux/balanceSlice"
import { Invoice } from "@prisma/client"
import {
    bankAccountStruct, invoiceStatusTypes, ledgerStruct,
    paymentStruct, currencyTypes
} from "./interface"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function calculateAccountBalance(
    data: bankAccountStruct[] | ledgerStruct[],
    account: string,
    currency: currencyTypes
) {

    data = data.sort((a, b) => a.date - b.date)
    let balance = 0
    data = data.map((row) => {
        balance += row.amount
        return {...row, balance}
    })
    store.dispatch(addBalance({balance, account, currency}))
    return data
}

export function getInvoiceStatus(invoice: Invoice, payments: {amount: number}[]): invoiceStatusTypes {

    const roundingMargin = 5
    if (payments.length === 0) {
        return invoiceStatusTypes.pending
    }
    const totalPayments = payments.reduce((acc, payment) => acc + payment.amount, 0)
    if (totalPayments === 0) {
        return invoiceStatusTypes.refund
    }
    if (totalPayments > invoice.amount + roundingMargin) {
        return invoiceStatusTypes.overpaid
    }
    if (totalPayments >= invoice.amount - roundingMargin) {
        return invoiceStatusTypes.paid
    }
    const now = new Date()
    const dueDate = new Date(invoice.due)
    if (totalPayments < invoice.amount) {
        if (now > dueDate) {
            return invoiceStatusTypes.overdue
        } else {
            return invoiceStatusTypes.partially_paid
        }
    }
    return invoiceStatusTypes.pending
}

export const currencyFormatter = (currency: currencyTypes) => {
    switch (currency) {
        case currencyTypes.AED:
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'AED',
            })
        case currencyTypes.EUR:
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'EUR',
            })
        case currencyTypes.BGN:
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'BGN',
            })
        case currencyTypes.USD:
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
            })
    }
}

export function numberFormatter(num: number, currency?: currencyTypes) {
    const absNum = Math.abs(num)

    let formattedNumber: string
    if (absNum >= 1000000000000) {
        formattedNumber = `${(num / 1000000000000).toFixed(2)}T`
    } else if (absNum >= 1000000000) {
        formattedNumber = `${(num / 1000000000).toFixed(2)}B`
    } else if (absNum >= 1000000) {
        formattedNumber = `${(num / 1000000).toFixed(2)}M`
    } else if (absNum >= 1000) {
        formattedNumber = `${(num / 1000).toFixed(2)}K`
    } else {
        formattedNumber = `${num.toFixed(2)}`
    }

    if (currency) {
        const formatter = currencyFormatter(currency)
        const parts = formatter.formatToParts(0)
        const symbol = parts.find(part => part.type === 'currency')?.value || ''
        return `${symbol}${formattedNumber}`
    }

    return formattedNumber
}

export interface PaymentAllocationSummary {
    id: string
    invoiceId: string | null
    invoiceNumber: string
    amount: number
}

export interface GroupedPayment {
    id: string
    payment: paymentStruct
    allocations: PaymentAllocationSummary[]
    totalAmount: number
}

export function groupPaymentsByParent(payments: paymentStruct[]): GroupedPayment[] {
    const groups = new Map<string, { parent: paymentStruct | null; children: paymentStruct[] }>()

    payments.forEach(payment => {
        const groupId = payment.payment_group_id ?? payment.id
        if (!groups.has(groupId)) {
            groups.set(groupId, { parent: null, children: [] })
        }
        const group = groups.get(groupId)!
        if (payment.payment_group_id == null) {
            group.parent = payment
        } else {
            group.children.push(payment)
        }
    })

    const results: GroupedPayment[] = []

    groups.forEach((group, groupId) => {
        const basePayment = group.parent ?? group.children[0]
        if (!basePayment) return

        const allocations: PaymentAllocationSummary[] = group.children.map(child => ({
            id: child.id,
            invoiceId: child.invoice_id ?? null,
            invoiceNumber: child.invoiceNumber,
            amount: Math.abs(child.amount),
        }))

        if (allocations.length === 0 && basePayment.invoice_id) {
            allocations.push({
                id: basePayment.id,
                invoiceId: basePayment.invoice_id,
                invoiceNumber: basePayment.invoiceNumber,
                amount: Math.abs(basePayment.amount),
            })
        }

        const totalAmount = allocations.length > 0
            ? allocations.reduce((sum, allocation) => sum + allocation.amount, 0)
            : Math.abs(basePayment.amount)

        results.push({
            id: groupId,
            payment: basePayment,
            allocations,
            totalAmount,
        })
    })

    return results
}

export function getReportPeriod(period: string): {start: Date, end: Date}[] {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()

    switch (period) {
        case 'last-6-months': {
            const periods: {start: Date, end: Date}[] = []
            for (let i = 5; i >= 0; i--) {
                const date = new Date(currentYear, currentMonth - i, 1)
                const start = new Date(date.getFullYear(), date.getMonth(), 1)
                const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)
                periods.push({ start, end })
            }
            return periods
        }
        case 'last-3-months': {
            const periods: {start: Date, end: Date}[] = []
            for (let i = 2; i >= 0; i--) {
                const date = new Date(currentYear, currentMonth - i, 1)
                const start = new Date(date.getFullYear(), date.getMonth(), 1)
                const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)
                periods.push({ start, end })
            }
            return periods
        }
        case 'last-4-quarters': {
            const periods: {start: Date, end: Date}[] = []
            const currentQuarter = Math.floor(currentMonth / 3)

            for (let i = 3; i >= 0; i--) {
                const quarterOffset = currentQuarter - i
                const year = currentYear + Math.floor(quarterOffset / 4)
                const quarter = ((quarterOffset % 4) + 4) % 4

                const startMonth = quarter * 3
                const start = new Date(year, startMonth, 1)
                const end = new Date(year, startMonth + 3, 0)
                periods.push({ start, end })
            }
            return periods
        }
        case 'this-year': {
            const start = new Date(currentYear, 0, 1)
            const end = new Date(now)
            return [{ start, end }]
        }
        case 'last-2-years': {
            const lastYearStart = new Date(currentYear - 1, 0, 1)
            const lastYearEnd = new Date(currentYear - 1, 11, 31)
            const thisYearStart = new Date(currentYear, 0, 1)
            const thisYearEnd = new Date(now)

            return [
                { start: lastYearStart, end: lastYearEnd },
                { start: thisYearStart, end: thisYearEnd }
            ]
        }
    }
    return []
}
