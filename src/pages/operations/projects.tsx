import { RootState } from '@/redux/store'
import { useEffect, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import ProjectTable from '@/components/portal/projects/projectTable'
import DeleteProject from '@/components/portal/projects/deleteProject'
import ProjectView from '@/components/portal/projects/projectView'
import { dataStore } from '@/redux/dataSlice'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import Loading from '@/components/ui/loading'
import ProjectFormWithFooter from '@/components/portal/projects/projectForm'
import { generateProjectPDF } from '@/lib/pdfExport/projectPDF'
import AccessDenied from '@/components/ui/noAccess'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getContactList, getInvoiceList, getProjectList, getTankList } from '@/lib/IO'
import { projectStruct } from '@/lib/interface'

export default function Projects() {

    const dispatch = useDispatch()
    const { pushDrawer, stack, closeDrawer } = useDrawer()

    const fetchingRef = useRef({
        projects: false,
        contacts: false,
        sales: false,
        purchases: false,
        tanks: false
    })

    const canEdit = useMemo(() => hasEditAccess('projects'), [])
    const canAccess = useMemo(() => hasViewAccess('projects'), [])

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const projects = useSelector((state: RootState) => state.data.projects)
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
        if (!sales.didFetch && !fetchingRef.current.sales) {
            fetchingRef.current.sales = true
            getInvoiceList('sale').then((data) => {
                dispatch(dataStore.setSales(data))
                fetchingRef.current.sales = false
            })
        }
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
        if (!projects.didFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then((data) => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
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
        contacts.didFetch, sales.didFetch, purchases.didFetch,
        canAccess, fetchingRef, projects, tanks.didFetch, dispatch
    ])

    const view = (project: projectStruct) => {
        pushDrawer({
            content: <ProjectView projectId={project.id} />,
            exportOverview: () => generateProjectPDF(project)
        })
    }

    const edit = (projectId: string) => {
        const { content, footer } = ProjectFormWithFooter({
            close: () => closeDrawer(stack.length), projectId
        })
        pushDrawer({content, footer})
    }

    const add = () => {
        const { content, footer } = ProjectFormWithFooter({
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        const project = projects.data.find((project) => project.id === id)
        pushDrawer({
            content: <DeleteProject
                project={project!}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    if (!canAccess) {
        return <AccessDenied />
    }

    if (!projects.didFetch) {
        return <Loading />
    }

    return (
        <ProjectTable
            data={projects.data}
            edit={edit}
            remove={remove}
            canEdit={canEdit}
            view={view}
            add={add}
        />
    )
}
