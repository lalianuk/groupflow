import { useMemo } from 'react'
import AccessDenied from '@/components/ui/noAccess'
import { hasViewAccess } from '@/lib/auth/authorization'
import ReportTable from '@/components/portal/reports/reportTable'

export default function BalanceSheetPage() {
    const canAccess = useMemo(() => hasViewAccess('balance-sheet'), [])
    if (!canAccess) return <AccessDenied />
    return <ReportTable isProfitLoss={false} />
}