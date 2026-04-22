import { useMemo } from "react"
import { hasViewAccess } from "@/lib/auth/authorization"
import ReconcileTable from "@/components/portal/reconcile/reconcileTable"
import AccessDenied from "@/components/ui/noAccess"

export default function Reconciliation() {

    const canAccess = useMemo(() => hasViewAccess('reconciliation'), [])
    if (!canAccess) {
        return <AccessDenied />
    }

    return (
        <ReconcileTable />
    )
}