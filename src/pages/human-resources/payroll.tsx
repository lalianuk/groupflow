import { useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { hasViewAccess, hasEditAccess } from '@/lib/auth/authorization'
import { getPayrollList } from '@/lib/IO'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import PayrollTable from '@/components/portal/payroll/payrollTable'
import PayrollView from '@/components/portal/payroll/payrollView'
import PayrollFormWithFooter from '@/components/portal/payroll/payrollForm'
import DeletePayroll from '@/components/portal/payroll/deletePayroll'
import Loading from '@/components/ui/loading'
import AccessDenied from '@/components/ui/noAccess'
import { generatePayrollPDF } from '@/lib/pdfExport/payrollPDF'
import { payrollStruct } from '@/lib/interface'

export default function PayrollPage() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        payrolls: false,
    })

    const payrolls = useSelector((state: RootState) => state.data.payrolls)

    const canView = hasViewAccess('payroll')
    const canEdit = hasEditAccess('payroll')

    useEffect(() => {
        if (!payrolls.didFetch && !fetchingRef.current.payrolls) {
            fetchingRef.current.payrolls = true
            getPayrollList().then((data) => {
                dispatch(dataStore.setPayrolls(data))
                fetchingRef.current.payrolls = false
            })
        }
    }, [payrolls, fetchingRef, dispatch])

    const view = (payroll: payrollStruct) => {
        pushDrawer({
            content: <PayrollView payrollId={payroll.id} />,
            footer: null,
            exportOverview: () => generatePayrollPDF(payroll)
        })
    }

    const edit = (id: string) => {
        const { content, footer } = PayrollFormWithFooter({
            payrollId: id,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({ content, footer })
    }

    const add = () => {
        const { content, footer } = PayrollFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({ content, footer })
    }

    const remove = (id: string) => {
        pushDrawer({
            content: (
                <DeletePayroll
                    payrollId={id}
                    close={() => closeDrawer(stack.length)}
                />
            ),
            footer: null
        })
    }

    if (!payrolls.didFetch || fetchingRef.current.payrolls) {
        return <Loading />
    }

    if (!canView) {
        return <AccessDenied />
    }

    return (
        <PayrollTable
            data={payrolls.data}
            canEdit={canEdit}
            view={view}
            edit={edit}
            remove={remove}
            add={add}
        />
    )
}