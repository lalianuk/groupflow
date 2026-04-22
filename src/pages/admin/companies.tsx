import { RootState } from '@/redux/store'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import { useDispatch, useSelector } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import CompanyTable from '@/components/portal/companies/companyTable'
import CompanyFormWithFooter from '@/components/portal/companies/companyForm'
import CompanyView from '@/components/portal/companies/companyView'
import { useEffect, useMemo, useRef } from 'react'
import Loading from '@/components/ui/loading'
import { generateCompanyPDF } from '@/lib/pdfExport/companyPDF'
import AccessDenied from '@/components/ui/noAccess'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getCompanyList } from '@/lib/IO'

export default function Companies() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const canAccess = useMemo(() => hasViewAccess('companies'), [])
    const canEdit = useMemo(() => hasEditAccess('companies'), [])

    const companies = useSelector((state: RootState) => state.data.companies)
    const isFetching = useRef(false)

    useEffect(() => {
        if (companies.didFetch) return
        if (isFetching.current) return
        isFetching.current = true
        getCompanyList().then((data) => {
            dispatch(dataStore.setCompanies(data))
            isFetching.current = false
        })
    }, [companies.didFetch, dispatch])

    const view = (id: string) => {
        const company = companies.data.find((company) => company.id === id)!
        pushDrawer({
            content: <CompanyView companyId={id} />,
            exportOverview: () => generateCompanyPDF(company)
        })
    }

    const edit = (id: string, fromView: boolean = false) => {
        const { content, footer } = CompanyFormWithFooter({
            companyId: id,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => {
                closeDrawer(fromView ? 1 : stack.length)
                dispatch(dataStore.refreshData())
            }
        })

        pushDrawer({content, footer})
    }

    const add = () => {
        const { content, footer } = CompanyFormWithFooter({
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => {
                closeDrawer(stack.length)
                dispatch(dataStore.refreshData())
            }
        })

        pushDrawer({content, footer})
    }

    if (!canAccess) {
        return <AccessDenied />
    }

    if (!companies.didFetch || isFetching.current) {
        return <Loading />
    }

    return (
        <CompanyTable
            data={companies.data}
            edit={edit}
            canEdit={canEdit}
            view={view}
            add={add}
        />
    )
}
