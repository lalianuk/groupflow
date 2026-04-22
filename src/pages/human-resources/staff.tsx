import { useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { RootState } from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { hasViewAccess, hasEditAccess } from '@/lib/auth/authorization'
import { getEmployeeList } from '@/lib/IO'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import EmployeeTable from '@/components/portal/employees/employeeTable'
import EmployeeView from '@/components/portal/employees/employeeView'
import EmployeeFormWithFooter from '@/components/portal/employees/employeeForm'
import DeleteEmployee from '@/components/portal/employees/deleteEmployee'
import { generateEmployeePDF } from '@/lib/pdfExport/employeePDF'
import { employeeStruct } from '@/lib/interface'
import Loading from '@/components/ui/loading'
import AccessDenied from '@/components/ui/noAccess'


export default function Personnel() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const fetchingRef = useRef({
        employees: false,
    })

    const employees = useSelector((state: RootState) => state.data.employees)

    const canView = hasViewAccess('employees')
    const canEdit = hasEditAccess('employees')

    useEffect(() => {
        if (!employees.didFetch && !fetchingRef.current.employees) {
            fetchingRef.current.employees = true
            getEmployeeList().then((data) => {
                dispatch(dataStore.setEmployees(data))
                fetchingRef.current.employees = false
            })
        }
    }, [employees, fetchingRef, dispatch])

    const view = (employee: employeeStruct) => {
        pushDrawer({
            content: <EmployeeView employeeId={employee.id} />,
            footer: null,
            exportOverview: () => generateEmployeePDF(employee),
        })
    }

    const edit = (id: string) => {
        const { content, footer } = EmployeeFormWithFooter({
            employeeId: id,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({ content, footer })
    }

    const add = () => {
        const { content, footer } = EmployeeFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({ content, footer })
    }

    const remove = (id: string) => {
        pushDrawer({
            content: (
                <DeleteEmployee
                    employee={employees.data.find(e => e.id === id)!}
                    close={() => closeDrawer(stack.length)}
                />
            ),
            footer: null
        })
    }

    if (!employees.didFetch || fetchingRef.current.employees) {
        return <Loading />
    }

    if (!canView) {
        return <AccessDenied />
    }

    return (
        <EmployeeTable
            data={employees.data}
            canEdit={canEdit}
            view={view}
            edit={edit}
            remove={remove}
            add={add}
        />
    )
}