import AccountTableView from "@/components/portal/accounts/accountTableView"
import AccessDenied from "@/components/ui/noAccess"
import { useMemo } from "react"
import { hasViewAccess } from "@/lib/auth/authorization"

export default function StaffLedgers() {
    const canAccess = useMemo(() => hasViewAccess('emp_ledgers'), [])
    if (!canAccess) {
        return <AccessDenied />
    }
    return <AccountTableView type='emp_ledgers' />
}