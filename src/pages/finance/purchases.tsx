import InvoiceTableView from "@/components/portal/invoice/invoiceTableView"
import AccessDenied from "@/components/ui/noAccess"
import { useMemo } from "react"
import { hasViewAccess } from "@/lib/auth/authorization"

export default function Purchases() {
    const canAccess = useMemo(() => hasViewAccess('purchases'), [])
    if (!canAccess) {
        return <AccessDenied />
    }
    return <InvoiceTableView type='purchase' />
}