import PaymentTable from "@/components/portal/payments/paymentTable"
import { RootState } from "@/redux/store"
import { Flex, Loader } from "@mantine/core"
import { useEffect, useMemo, useRef, useState } from "react"
import { useSelector, useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { useDrawer } from "@/components/portal/shell/drawerStack"
import DeletePayment from "@/components/portal/payments/deletePayment"
import PaymentView from "@/components/portal/payments/paymentView"
import PaymentFormWithFooter from "@/components/portal/payments/paymentFrom"
import AssignPaymentWithFooter from "@/components/portal/payments/assignPayment"
import { generatePaymentPDF } from "@/lib/pdfExport/paymentPDF"
import AccessDenied from "@/components/ui/noAccess"
import { hasViewAccess, hasEditAccess } from "@/lib/auth/authorization"
import { getPaymentList } from "@/lib/IO"
import { paymentStruct } from "@/lib/interface"

export default function Payments() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        payments: false,
    })

    const [activeTab, setActiveTab] = useState<string | null>('payments')
    const [data, setData] = useState<paymentStruct[]>([])

    const payments = useSelector((state: RootState) => state.data.payments)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const contacts = useSelector((state: RootState) => state.data.contacts)

    const canEdit = useMemo(() => hasEditAccess('payments'), [])
    const canAccess = useMemo(() => hasViewAccess('payments'), [])

    useEffect(() => {
        if (!payments.didFetch && !fetchingRef.current.payments) {
            fetchingRef.current.payments = true
            getPaymentList().then((data) => {
                dispatch(dataStore.setPayments(data))
                fetchingRef.current.payments = false
            })
        }
    }, [fetchingRef, payments, sales, purchases, contacts, dispatch])

    useEffect(() => {
        if (!payments.didFetch) return
        const filteredData = payments.data.filter(payment =>
            activeTab === 'payments' ? !payment.is_future : payment.is_future
        )
        setData(filteredData)
    }, [activeTab, payments])

    const add = () => {
        const { content, footer } = PaymentFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const edit = (id: string) => {
        const { content, footer } = PaymentFormWithFooter({
            close: () => closeDrawer(stack.length), paymentId: id
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        pushDrawer({
            content: <DeletePayment
                payment={payments.data.find(p => p.id === id)!}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    const view = (payment: paymentStruct) => {
        pushDrawer({
            content: <PaymentView paymentId={payment.id} />,
            exportOverview: () => generatePaymentPDF(payment)
        })
    }

    const assignPayment = () => {
        const { content, footer } = AssignPaymentWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    if (!payments.didFetch) {
        return (
            <Flex justify="center" align="center" style={{height: '100vh'}}>
                <Loader color="indigo" size="xl" type="bars" />
            </Flex>
        )
    }

    if (!canAccess) {
        return <AccessDenied />
    }


    return (
        <PaymentTable
            data={data.filter(p => p.payment_group_id === null && !p.is_assigned)}
            add={add}
            edit={edit}
            remove={remove}
            view={view}
            canEdit={canEdit}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            assignPayment={assignPayment}
        />
    )
}
