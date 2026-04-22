import store from "@/redux/store"
import { dashboardExportStruct } from "@/lib/interface"
import { calculateAccountBalance } from "./utils"
import { currencyTypes } from "./interface"
import {
    getAccountList, getTransactionList, getProjectList, getInvoiceList,getPaymentList
} from "./IO"

export async function getExportData(): Promise<dashboardExportStruct> {

    const state = store.getState().data

    const [bankAccountsList, ledgerAccountsList] = await Promise.all([
        getAccountList('statements'),
        getAccountList('ledgers')
    ])

    const bankAccountPromises = bankAccountsList
        .filter(account => account.id && account.currency)
        .map(async account => {
            const accountId = account.id!
            let data = state.accounts[accountId]?.data

            if (!data || !state.accounts[accountId]?.didFetch) {
                const transactions = await getTransactionList('statements', accountId)
                if (transactions) {
                    data = calculateAccountBalance(transactions, accountId, account.currency! as currencyTypes)
                }
            }

            return {
                account: accountId,
                data: data || [],
                meta: {
                    display_name: account.display_name!,
                    currency: account.currency! as currencyTypes
                }
            }
        })

    const bankAccountResults = await Promise.all(bankAccountPromises)
    const bankAccountMap: { [account: string]: any[] } = {}
    const bankAccountMetaMap: { [account: string]: { display_name: string, currency: currencyTypes } } = {}
    bankAccountResults.forEach(({ account, data, meta }) => {
        bankAccountMap[account] = data
        bankAccountMetaMap[account] = meta
    })

    const ledgerAccountPromises = ledgerAccountsList
        .filter(account => account.id && account.currency)
        .map(async account => {
            const accountId = account.id!
            let data = state.accounts[accountId]?.data

            if (!data || !state.accounts[accountId]?.didFetch) {
                const transactions = await getTransactionList('ledgers', accountId)
                if (transactions) {
                    data = calculateAccountBalance(transactions, accountId, account.currency! as currencyTypes)
                }
            }

            return {
                account: accountId,
                data: data || [],
                meta: {
                    display_name: account.display_name!,
                    currency: account.currency! as currencyTypes
                }
            }
        })

    const ledgerAccountResults = await Promise.all(ledgerAccountPromises)
    const ledgerAccountMap: { [account: string]: any[] } = {}
    const ledgerAccountMetaMap: { [account: string]: { display_name: string, currency: currencyTypes } } = {}
    ledgerAccountResults.forEach(({ account, data, meta }) => {
        ledgerAccountMap[account] = data
        ledgerAccountMetaMap[account] = meta
    })

    const [projectsData, salesData, purchasesData, paymentsData] = await Promise.all([
        !state.projects.didFetch ? getProjectList() : Promise.resolve(state.projects.data),
        !state.sales.didFetch ? getInvoiceList('sale') : Promise.resolve(state.sales.data),
        !state.purchases.didFetch ? getInvoiceList('purchase') : Promise.resolve(state.purchases.data),
        !state.payments.didFetch ? getPaymentList() : Promise.resolve(state.payments.data)
    ])

    const invoices = [...salesData, ...purchasesData]

    const res: dashboardExportStruct = {
        bankAccounts: bankAccountMap,
        ledgerAccounts: ledgerAccountMap,
        bankAccountMeta: bankAccountMetaMap,
        ledgerAccountMeta: ledgerAccountMetaMap,
        projects: projectsData,
        invoices: invoices,
        payments: paymentsData
    }

    return res
}