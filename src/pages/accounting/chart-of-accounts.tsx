import { RootState } from '@/redux/store'
import { useEffect, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import ChartTable from '@/components/portal/chart/chartTable'
import { dataStore } from '@/redux/dataSlice'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import Loading from '@/components/ui/loading'
import ChartFormWithFooter from '@/components/portal/chart/chartForm'
import DeleteChart from '@/components/portal/chart/deleteChart'
import ChartView from '@/components/portal/chart/chartView'
import AccessDenied from "@/components/ui/noAccess"
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getChartOfAccountsList } from '@/lib/IO'
import type { ChartOfAccounts } from '@prisma/client'

export default function ChartOfAccounts() {

    const dispatch = useDispatch()
    const { pushDrawer, stack, closeDrawer } = useDrawer()

    const fetchingRef = useRef({
        chart: false,
    })

    const canEdit = useMemo(() => hasEditAccess('chart'), [])
    const canAccess = useMemo(() => hasViewAccess('chart'), [])

    const chart = useSelector((state: RootState) => state.data.chart)

    useEffect(() => {
        if (!canAccess) return
        if (!chart.didFetch && !fetchingRef.current.chart) {
            fetchingRef.current.chart = true
            getChartOfAccountsList().then((data) => {
                dispatch(dataStore.setChartOfAccounts(data))
                fetchingRef.current.chart = false
            })
        }
    }, [
        chart.didFetch, canAccess, fetchingRef, dispatch
    ])

    const view = (account: ChartOfAccounts) => {
        pushDrawer({
            content: <ChartView account={account} />
        })
    }

    const edit = (accountId: string) => {
        const account = chart.data.find((acc) => acc.id === accountId)
        const { content, footer } = ChartFormWithFooter({
            close: () => closeDrawer(stack.length),
            account
        })
        pushDrawer({content, footer})
    }

    const add = () => {
        const { content, footer } = ChartFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        const account = chart.data.find((acc) => acc.id === id)
        pushDrawer({
            content: <DeleteChart
                account={account!}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    if (!canAccess) {
        return <AccessDenied />
    }

    if (!chart.didFetch) {
        return <Loading />
    }

    return (
        <ChartTable
            data={chart.data}
            edit={edit}
            remove={remove}
            canEdit={canEdit}
            view={view}
            add={add}
        />
    )
}