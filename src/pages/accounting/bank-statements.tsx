import AccountTableView from "@/components/portal/accounts/accountTableView"
import AccessDenied from "@/components/ui/noAccess"
import { useMemo } from "react"
import { hasViewAccess } from "@/lib/auth/authorization"

export default function BankStatements() {
    const canAccess = useMemo(() => hasViewAccess('statements'), [])
    if (!canAccess) {
        return <AccessDenied />
    }
    return <AccountTableView type='statements' />
}