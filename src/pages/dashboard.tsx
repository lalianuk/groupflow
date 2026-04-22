import { useState, useEffect, useRef } from "react"
import { hasViewAccess } from "@/lib/auth/authorization"
import { generateDashboardPDF } from "@/lib/pdfExport/dashboardPDF"
import { getExportData } from "@/lib/getExportData"
import { requireAuth } from "@/lib/auth/serverSideAuth"
import BalanceCard from "@/components/portal/dashbaord/balanceCard"
import CashflowBreakdownChart from "@/components/portal/dashbaord/cashflowBarChart"
import InvoiceBreakdownCard from "@/components/portal/dashbaord/invoiceBarChart"
import RecentInvoicesCard from "@/components/portal/dashbaord/recentInvoices"
import TopContactsCard from "@/components/portal/dashbaord/topContacts"
import RecentPaymentsCard from "@/components/portal/dashbaord/recentPayments"
import { getAccountList } from "@/lib/IO"
import { currencyTypes } from "@/lib/interface"
import { useDispatch, useSelector } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { LedgerMetadata, StatementMetadata } from "@prisma/client"
import {
    Wallet, TrendingUp, LucideIcon, ChevronUp,Users, Receipt, FileDown
} from "lucide-react"
import {
    Stack, Group, Text, SimpleGrid, Box, Paper, Divider, Collapse, Button
} from "@mantine/core"
import { RootState } from "@/redux/store"

interface CollapsibleSectionProps {
    title: string
    icon: LucideIcon
    isOpen: boolean
    onToggle: () => void
    children: React.ReactNode
}

function CollapsibleSection({
    title, icon: Icon, isOpen, onToggle, children
}: CollapsibleSectionProps) {
    return (
        <Paper
            radius="md"
            withBorder
            style={{overflow: 'hidden'}}
        >
            <Group
                justify="space-between"
                onClick={onToggle}
                p="md"
                style={{ cursor: 'pointer', userSelect: 'none' }}
                className="hover:bg-gray-50"
            >
                <Group gap="xs">
                    <Icon size={18} className="text-muted-foreground" />
                    <Text fw={500}>{title}</Text>
                </Group>
                <ChevronUp
                    size={18}
                    className="text-muted-foreground"
                    style={{
                        transform: isOpen
                            ? 'rotate(0deg)'
                            : 'rotate(-180deg)',
                        transition: 'transform 0.3s ease-in-out'
                    }}
                />
            </Group>

            <Collapse in={isOpen} transitionDuration={300} bg='rgb(252,252,252)'>
                <Box p="md" pt='md'>
                    {children}
                </Box>
            </Collapse>
        </Paper>
    )
}

export default function Dashboard() {

    const dispatch = useDispatch()

    const [openSections, setOpenSections] = useState<string[]>(['Liquid Balance'])
    const [exportLoading, setExportLoading] = useState(false)
    const [bankAccounts, setBankAccounts] = useState<StatementMetadata[]>([])
    const [ledgerAccounts, setLedgerAccounts] = useState<LedgerMetadata[]>([])

    const accountsMetadata = useSelector((state: RootState) => state.data.accountsMetadata)

    const isFetching = useRef({
        bank: false,
        ledger: false
    })

    useEffect(() => {
        if (!isFetching.current.bank && !accountsMetadata.statements.didFetch) {
            isFetching.current.bank = true
            getAccountList('statements').then((accounts) => {
                dispatch(dataStore.setAccountNames({accounts, type: 'statements'}))
                setBankAccounts(accounts)
                isFetching.current.bank = false
            })
        }
        if (!isFetching.current.ledger && !accountsMetadata.ledgers.didFetch) {
            isFetching.current.ledger = true
            getAccountList('ledgers').then((accounts) => {
                dispatch(dataStore.setAccountNames({accounts, type: 'ledgers'}))
                setLedgerAccounts(accounts as LedgerMetadata[])
                isFetching.current.ledger = false
            })
        }
    }, [dispatch, accountsMetadata])

    const toggleSection = (section: string) => {
        setOpenSections(current =>
            current.includes(section)
                ? current.filter(s => s !== section)
                : [...current, section]
        )
    }

    const sections = [
        {
            title: 'Liquid Balance',
            icon: Wallet,
            access: hasViewAccess('dashboard', 'liquidity'),
            content: <>
                <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 4 }}>
                    {bankAccounts
                        .filter(account => account.id && account.display_name && account.currency)
                        .map(account => (
                            <BalanceCard
                                key={account.id!}
                                account={account.id!}
                                title={account.display_name!}
                                type="statements"
                                currency={account.currency! as currencyTypes}
                            />
                        ))}
                </SimpleGrid>

                <Divider my="md" />

                <Group gap="xs">
                    <TrendingUp size={18} className="text-muted-foreground" />
                    <Text fw={500}>Ledger Accounts</Text>
                </Group>

                <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 4 }} mt="md">
                    {ledgerAccounts
                        .filter(account => account.id && account.display_name && account.currency)
                        .map(account => (
                            <BalanceCard
                                key={account.id!}
                                account={account.id!}
                                title={account.display_name!}
                                type="ledgers"
                                currency={account.currency! as currencyTypes}
                            />
                        ))}
                </SimpleGrid>
            </>
        },
        {
            title: 'Cashflow',
            icon: TrendingUp,
            access: hasViewAccess('dashboard', 'cashflow'),
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                    <CashflowBreakdownChart />
                    <InvoiceBreakdownCard />
                </SimpleGrid>
            )
        },
        {
            title: 'Contacts',
            icon: Users,
            access: hasViewAccess('dashboard', 'contacts'),
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                    <TopContactsCard type="customer" />
                    <TopContactsCard type="supplier" />
                </SimpleGrid>
            )
        },
        {
            title: 'Recent Invoices',
            icon: Receipt,
            access: hasViewAccess('dashboard', 'invoices'),
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                    <RecentInvoicesCard type="sale" />
                    <RecentInvoicesCard type="purchase" />
                </SimpleGrid>
            )
        },
        {
            title: 'Payments',
            icon: Wallet,
            access: hasViewAccess('dashboard', 'payments'),
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                    <RecentPaymentsCard type="recent" />
                    <RecentPaymentsCard type="scheduled" />
                </SimpleGrid>
            )
        },
    ]

    return (
        <Stack gap="lg" p="lg">
            <Group w="100%" justify="flex-end">
                <Button
                    variant="outline"
                    radius="md"
                    loading={exportLoading}
                    onClick={() => {
                        setExportLoading(true)
                        getExportData().then((data) => {
                            const pdf = generateDashboardPDF(data)
                            const pdfUrl = pdf.output('bloburl')
                            window.open(pdfUrl, '_blank')
                            setExportLoading(false)
                        })
                    }}
                >
                    <Group gap="xs">
                        <FileDown size={16} />
                        Export Summary
                    </Group>
                </Button>
            </Group>
            {sections.map(({ title, icon, access, content }) =>
                access && (
                    <CollapsibleSection
                        key={title}
                        title={title}
                        icon={icon}
                        isOpen={openSections.includes(title)}
                        onToggle={() => toggleSection(title)}
                    >
                        {content}
                    </CollapsibleSection>
                )
            )}
        </Stack>
    )
}

export const getServerSideProps = requireAuth()