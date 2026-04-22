import InvoiceTable from "@/components/portal/invoice/invoiceTable"
import { useEffect, useMemo, useRef } from "react"
import DeleteInvoice from "@/components/portal/invoice/deleteInvoice"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import InvoiceView from "@/components/portal/invoice/invoiceView"
import { dataStore } from "@/redux/dataSlice"
import { useDrawer } from "../shell/drawerStack"
import InvoiceFormWithFooter from "@/components/portal/invoice/invoiceForm"
import InvoiceTransactionWithFooter from "@/components/portal/invoice/invoiceTransaction"
import { generateInvoicePDF } from "@/lib/pdfExport/invoicePDF"
import { hasEditAccess } from "@/lib/auth/authorization"
import { invoiceStruct } from "@/lib/interface"
import Loading from "@/components/ui/loading"
import {
    getCompanyList, getContactList, getInvoiceList, getPaymentList, getProjectList
} from "@/lib/IO"


export default function InvoiceTableView({type}: {type: 'sale' | 'purchase'}) {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        invoices: false,
        contacts: false,
        companies: false,
        projects: false,
        payments: false,
    })

    const canEdit = useMemo(() => hasEditAccess(`${type}s`), [type])

    const invoices = useSelector((state: RootState) =>
        type === 'sale' ? state.data.sales : state.data.purchases
    )
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const projects = useSelector((state: RootState) => state.data.projects)
    const payments = useSelector((state: RootState) => state.data.payments)

    useEffect(() => {
        if (invoices.didFetch || fetchingRef.current.invoices) return
        fetchingRef.current.invoices = true

        getInvoiceList(type)
            .then((data) => {
                dispatch(type === 'sale' ? dataStore.setSales(data) : dataStore.setPurchases(data))
                fetchingRef.current.invoices = false
            })
    }, [type, invoices, dispatch])

    useEffect(() => {
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
        if (!companies.didFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then((data) => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
        if (!invoices.didFetch && !fetchingRef.current.invoices) {
            fetchingRef.current.invoices = true
            getInvoiceList(type).then((data) => {
                dispatch(type === 'sale' ? dataStore.setSales(data) : dataStore.setPurchases(data))
                fetchingRef.current.invoices = false
            })
        }
    }, [contacts, companies, projects, payments, invoices, type, dispatch])

    const refreshData = async () => {
        fetchingRef.current.invoices = false
        dispatch(dataStore.refreshData())
    }
    const add = () => {
        const { content, footer } = InvoiceFormWithFooter({
            type, close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }
    const edit = (id: string) => {
        const { content, footer } = InvoiceFormWithFooter({
            type,
            invoiceId: id,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }
    const transaction = (id: string, transactionType: 'payment' | 'refund') => {
        const result = InvoiceTransactionWithFooter({
            invoiceId: id,
            refresh: refreshData,
            type: transactionType,
            close: () => closeDrawer(stack.length),
            invoiceType: type
        })
        if (!result) return
        const { content, footer } = result
        pushDrawer({content, footer})
    }
    const remove = (id: string) => {
        pushDrawer({
            content: <DeleteInvoice
                invoiceId={id}
                refresh={refreshData}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    const view = (invoice: invoiceStruct) => {
        pushDrawer({
            content: <InvoiceView invoiceId={invoice.id} />,
            exportOverview: () => generateInvoicePDF(invoice)
        })
    }

    if (Object.values(fetchingRef.current).some((fetching) => fetching) || !invoices.didFetch) {
        return <Loading />
    }

    return (
        <InvoiceTable
            data={invoices.data}
            add={add}
            edit={edit}
            remove={remove}
            transaction={transaction}
            canEdit={canEdit}
            view={view}
        />
    )
}
