import InvoiceTableView from "@/components/portal/invoice/invoiceTableView"
import AccessDenied from "@/components/ui/noAccess"
import { hasViewAccess } from "@/lib/auth/authorization"
import { useMemo } from "react"

export default function Sales() {
    const canAccess = useMemo(() => hasViewAccess('sales'), [])
    if (!canAccess) {
        return <AccessDenied />
    }
    return <InvoiceTableView type='sale' />
}