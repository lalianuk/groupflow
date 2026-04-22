import { RootState } from '@/redux/store'
import { useEffect, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import TankTable from '@/components/portal/tanks/tankTable'
import { dataStore } from '@/redux/dataSlice'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import Loading from '@/components/ui/loading'
import TankFormWithFooter from '@/components/portal/tanks/tankForm'
import DeleteTank from '@/components/portal/tanks/deleteTank'
import TankView from '@/components/portal/tanks/tankView'
import TankOperationWithFooter from '@/components/portal/tanks/tankOperation'
import { generateTankPDF } from '@/lib/pdfExport/tankPDF'
import AccessDenied from "@/components/ui/noAccess"
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getCompanyList, getContactList, getInvoiceList, getTankList } from '@/lib/IO'
import { tankStruct } from '@/lib/interface'

export default function Tanks() {

    const dispatch = useDispatch()
    const { pushDrawer, stack, closeDrawer } = useDrawer()

    const fetchingRef = useRef({
        tanks: false,
        contacts: false,
        companies: false,
        purchases: false,
    })

    const canEdit = useMemo(() => hasEditAccess('tanks'), [])
    const canAccess = useMemo(() => hasViewAccess('tanks'), [])

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const tanks = useSelector((state: RootState) => state.data.tanks)

    useEffect(() => {
        if (!canAccess) return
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
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then((data) => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
    }, [
        contacts.didFetch, companies.didFetch, purchases.didFetch, canAccess, fetchingRef, tanks.didFetch, dispatch
    ])

    const view = (tank: tankStruct) => {
        pushDrawer({
            content: <TankView tankId={tank.id} />,
            exportOverview: () => generateTankPDF(tank)
        })
    }

    const edit = (tankId: string) => {
        const { content, footer } = TankFormWithFooter({
            close: () => closeDrawer(stack.length), tankId
        })
        pushDrawer({content, footer})
    }

    const add = () => {
        const { content, footer } = TankFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        const tank = tanks.data.find((tank) => tank.id === id)
        pushDrawer({
            content: <DeleteTank
                tank={tank!}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    const load = (id: string) => {
        const { content, footer } = TankOperationWithFooter({
            close: () => closeDrawer(stack.length),
            tankId: id,
            operation: 'load'
        })
        pushDrawer({content, footer})
    }

    const discharge = (id: string) => {
        const { content, footer } = TankOperationWithFooter({
            close: () => closeDrawer(stack.length), tankId: id, operation: 'discharge'
        })
        pushDrawer({content, footer})
    }

    const transfer = (id: string) => {
        const { content, footer } = TankOperationWithFooter({
            close: () => closeDrawer(stack.length), tankId: id, operation: 'transfer'
        })
        pushDrawer({content, footer})
    }

    if (!canAccess) {
        return <AccessDenied />
    }

    if (!tanks.didFetch) {
        return <Loading />
    }

    return (
        <TankTable
            data={tanks.data}
            edit={edit}
            remove={remove}
            canEdit={canEdit}
            view={view}
            add={add}
            load={load}
            discharge={discharge}
            transfer={transfer}
        />
    )
}