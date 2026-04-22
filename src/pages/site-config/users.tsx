import { RootState } from '@/redux/store'
import { getUserList } from '@/lib/IO'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import { useDispatch, useSelector } from 'react-redux'
import { dataStore } from '@/redux/dataSlice'
import { useEffect, useRef, useMemo, useCallback } from 'react'
import Loading from '@/components/ui/loading'
import AccessDenied from '@/components/ui/noAccess'
import { hasAdminAccess } from '@/lib/auth/authorization'
import UserTable from '@/components/portal/users/userTable'
import UserView from '@/components/portal/users/userView'
import UserFormWithFooter from '@/components/portal/users/userForm'
import PasswordChangeFormWithFooter from '@/components/portal/users/passwordChangeForm'
import DeleteUser from '@/components/portal/users/deleteUser'

export default function Users() {

    const dispatch = useDispatch()
    const { pushDrawer, closeDrawer, stack } = useDrawer()

    const isFetching = useRef(false)
    const users = useSelector((state: RootState) => state.data.users)

    const isAdmin = useMemo(() => hasAdminAccess(), [])

    const refreshUsers = useCallback(async () => {
        isFetching.current = true
        const data = await getUserList()
        dispatch(dataStore.setUsers(data))
        isFetching.current = false
    }, [dispatch])

    const view = (id: string) => {
        pushDrawer({
            content: <UserView userId={id}/>
        })
    }

    const edit = (id: string, fromView: boolean = false) => {
        const user = users.data.find(u => u.id === id)
        const { content, footer } = UserFormWithFooter({
            userId: id,
            user,
            refresh: refreshUsers,
            close: () => closeDrawer(fromView ? 1 : stack.length)
        })
        pushDrawer({content, footer})
    }

    const changePassword = (id: string) => {
        const { content, footer } = PasswordChangeFormWithFooter({
            userId: id,
            refresh: refreshUsers,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    const remove = async (id: string) => {
        const user = users.data.find(u => u.id === id)
        if (user) {
            pushDrawer({
                content: <DeleteUser
                    user={user}
                    refresh={refreshUsers}
                    close={() => closeDrawer(stack.length)}
                />
            })
        }
    }

    const add = () => {
        const { content, footer } = UserFormWithFooter({
            refresh: refreshUsers,
            close: () => closeDrawer(stack.length)
        })
        pushDrawer({content, footer})
    }

    useEffect(() => {
        if (users.didFetch) return
        if (isFetching.current) return
        refreshUsers()
    }, [users.didFetch, isFetching, refreshUsers, dispatch])

    if (!isAdmin) {
        return <AccessDenied />
    }

    if (!users.didFetch || isFetching.current) {
        return <Loading />
    }

    return (
        <UserTable
            data={users.data}
            edit={edit}
            canEdit={isAdmin}
            view={view}
            remove={remove}
            changePassword={changePassword}
            add={add}
        />
    )
}