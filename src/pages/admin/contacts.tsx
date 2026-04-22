import ContactTable from '@/components/portal/contact/contactTable'
import { RootState } from '@/redux/store'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import { useEffect, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import ContactView from '@/components/portal/contact/contactView'
import DeleteContact from '@/components/portal/contact/deleteContact'
import { dataStore } from '@/redux/dataSlice'
import Loading from '@/components/ui/loading'
import ContactFormWithFooter from '@/components/portal/contact/contactForm'
import { generateContactPDF } from '@/lib/pdfExport/contactPDF'
import { generateContactSOA } from '@/lib/pdfExport/contactSOA'
import AccessDenied from '@/components/ui/noAccess'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getContactList } from '@/lib/IO'
import { contactStruct } from '@/lib/interface'

export default function Contacts() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const canEdit = useMemo(() => hasEditAccess('contacts'), [])
    const canAccess = useMemo(() => hasViewAccess('contacts'), [])

    const isFetching = useRef(false)
    const contacts = useSelector((state: RootState) => state.data.contacts)

    useEffect(() => {
        if (isFetching.current || contacts.didFetch) return
        isFetching.current = true
        getContactList().then((data) => {
            dispatch(dataStore.setContacts(data))
            isFetching.current = false
        })
    }, [contacts.didFetch, dispatch])

    const view = (contact: contactStruct) => {
        pushDrawer({
            content: <ContactView contactId={contact.id} />,
            exportOverview: () => generateContactPDF(contact),
            exportSOA: () => generateContactSOA(contact)
        })
    }

    const edit = (id: string, fromView: boolean = false) => {
        const { content, footer } = ContactFormWithFooter({
            contactId: id,
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => {
                closeDrawer(fromView ? 1 : stack.length)
                dispatch(dataStore.refreshData())
            }
        })
        pushDrawer({content, footer})
    }

    const add = () => {
        const { content, footer } = ContactFormWithFooter({
            refresh: () => dispatch(dataStore.refreshData()),
            close: () => {
                closeDrawer(stack.length)
                dispatch(dataStore.refreshData())
            }
        })
        pushDrawer({content, footer})
    }

    const remove = (id: string) => {
        const active = contacts.data.find((contact) => contact.id === id)
        pushDrawer({
            content: <DeleteContact
                contact={active!}
                refresh={() => dispatch(dataStore.refreshData())}
                close={() => closeDrawer(stack.length)}
            />
        })
    }

    if (!canAccess) {
        return <AccessDenied />
    }

    if (!contacts.didFetch || isFetching.current) {
        return <Loading />
    }

    return (
        <ContactTable
            data={contacts.data}
            edit={edit}
            remove={remove}
            canEdit={canEdit}
            view={view}
            add={add}
        />
    )
}