"use client"

import { useRouter, usePathname } from "next/navigation"
import { useSelector, useDispatch } from "react-redux"
import { RootState } from "@/redux/store"
import { logout } from "@/lib/IO"
import { reduxLogout } from "@/redux/authSlice"
import { notifications } from '@mantine/notifications'
import router from "next/router"
import { hasAdminAccess } from "@/lib/auth/authorization"
import { useMemo } from "react"
import {
    DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import {
    Archive, BookText, Building2, Contact, Cylinder, FolderKanban,
    LogOut, Package, Receipt, Scale, Ship, ShoppingCart, Store,
    TrendingUp, Users, UserPlus, Wallet, ChevronsUpDown, Settings, BarChart3, Palette
} from "lucide-react"
import {
    Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
    SidebarGroupLabel, SidebarHeader, SidebarMenu,
    SidebarMenuButton, SidebarMenuItem, useSidebar
} from "@/components/ui/sidebar"
import { useSiteBranding } from '@/components/portal/site-branding/context'
import { BrandMark } from '@/components/portal/site-branding/BrandMark'

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
    const { branding } = useSiteBranding()

    return (
        <Sidebar variant="inset" {...props}>
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <button onClick={() => router.push('/dashboard')}>
                                <div className="flex aspect-square size-12 items-center justify-center rounded-lg">
                                    <BrandMark branding={branding} size={48} radius={12} />
                                </div>
                                <div className="grid flex-1 text-left text-sm leading-tight">
                                    <span className="truncate font-semibold tracking-wide">{branding.appName}</span>
                                    <span className="truncate text-xs">{branding.appDescription}</span>
                                </div>
                            </button>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
                <NavPrimary />
                <NavSecondary className="mt-auto" />
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    )
}

function NavUser() {

    const name = useSelector((state: RootState) => state.auth.name)
    const email = useSelector((state: RootState) => state.auth.email)

    const { isMobile } = useSidebar()
    const dispatch = useDispatch()
    const router = useRouter()

    const handleLogout = async () => {
        const result = await logout()

        if (result.success) {
            dispatch(reduxLogout())
            router.push('/login')
        } else {
            notifications.show({
                title: 'Error',
                message: result.error || 'Failed to logout. Please try again.',
                color: 'red',
            })
        }
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                        >
                            <div className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-semibold">{name}</span>
                                <span className="truncate text-xs">{email}</span>
                            </div>
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                        side={isMobile ? "bottom" : "right"}
                        align="end"
                        sideOffset={4}
                    >
                        <DropdownMenuItem onClick={handleLogout}>
                            <LogOut className="size-4" />
                            <span className="ml-2">Log out</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}

function NavPrimary() {
    const router = useRouter()
    const pathname = usePathname()

    const isAdmin = useMemo(() => hasAdminAccess(), [])

    return (
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">

            {isAdmin && (
                <>
                    <SidebarGroupLabel>Site Administration</SidebarGroupLabel>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                onClick={() => router.push('/site-config/branding')}
                                data-active={pathname === '/site-config/branding'}
                                className="data-[active=true]:bg-sidebar-accent"
                            >
                                <Palette />
                                <span>Branding</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                onClick={() => router.push('/site-config/users')}
                                data-active={pathname === '/site-config/users'}
                                className="data-[active=true]:bg-sidebar-accent"
                            >
                                <Settings />
                                <span>User Management</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </>
            )}

            <SidebarGroupLabel>Accounting</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/bank-statements')}
                        data-active={pathname === '/accounting/bank-statements'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Receipt />
                        <span>Bank Statements</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/ledger-accounts')}
                        data-active={pathname === '/accounting/ledger-accounts'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <BookText />
                        <span>Ledger Accounts</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/chart-of-accounts')}
                        data-active={pathname === '/accounting/chart-of-accounts'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <BarChart3 />
                        <span>Chart of Accounts</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/reconciliation')}
                        data-active={pathname === '/accounting/reconciliation'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Package />
                        <span>Reconciliation</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/profit-loss')}
                        data-active={pathname === '/accounting/profit-loss'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <TrendingUp />
                        <span>Profit & Loss</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/accounting/balance-sheet')}
                        data-active={pathname === '/accounting/balance-sheet'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Scale />
                        <span>Balance Sheet</span>
                    </SidebarMenuButton>

                </SidebarMenuItem>
            </SidebarMenu>

            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/admin/archive')}
                        data-active={pathname === '/admin/archive'}
                        className="data-[active=true]:bg-sidebar-accent"
                        disabled={true}
                    >
                        <Archive />
                        <span>Archive</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/admin/companies')}
                        data-active={pathname === '/admin/companies'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Building2 />
                        <span>Companies</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/admin/contacts')}
                        data-active={pathname === '/admin/contacts'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Contact />
                        <span>Contacts</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

            <SidebarGroupLabel>Finance</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/finance/sales')}
                        data-active={pathname === '/finance/sales'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <ShoppingCart />
                        <span>Sales</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/finance/purchases')}
                        data-active={pathname === '/finance/purchases'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Store />
                        <span>Purchases</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/finance/payments')}
                        data-active={pathname === '/finance/payments'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Wallet />
                        <span>Payments</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

            <SidebarGroupLabel>Human Resources</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/human-resources/staff')}
                        data-active={pathname === '/human-resources/staff'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Users />
                        <span>Staff</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/human-resources/payroll')}
                        data-active={pathname === '/human-resources/payroll'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Wallet />
                        <span>Payroll</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/human-resources/staff-ledgers')}
                        data-active={pathname === '/human-resources/staff-ledgers'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <BookText />
                        <span>Staff Ledgers</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

            <SidebarGroupLabel>Operations</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/operations/projects')}
                        data-active={pathname === '/operations/projects'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <FolderKanban />
                        <span>Projects</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/operations/tanks')}
                        data-active={pathname === '/operations/tanks'}
                        className="data-[active=true]:bg-sidebar-accent"
                    >
                        <Cylinder />
                        <span>Tanks</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/operations/vessels')}
                        data-active={pathname === '/operations/vessels'}
                        className="data-[active=true]:bg-sidebar-accent"
                        disabled={true}
                    >
                        <Ship />
                        <span>Vessels</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

            <SidebarGroupLabel>Negotiations</SidebarGroupLabel>
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton
                        onClick={() => router.push('/negotiations/products')}
                        data-active={pathname === '/negotiations/products'}
                        className="data-[active=true]:bg-sidebar-accent"
                        disabled={true}
                    >
                        <Package />
                        <span>Products</span>
                    </SidebarMenuButton>
                    <SidebarMenuButton
                        onClick={() => router.push('/negotiations/prospected-contacts')}
                        data-active={pathname === '/negotiations/prospected-contacts'}
                        className="data-[active=true]:bg-sidebar-accent"
                        disabled={true}
                    >
                        <UserPlus />
                        <span>Prospected Contacts</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>

        </SidebarGroup>
    )
}

function NavSecondary({ ...props }: React.ComponentPropsWithoutRef<typeof SidebarGroup>) {

    const router = useRouter()

    return (
        <SidebarGroup {...props}>
            <SidebarGroupContent>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            onClick={() => router.push('/guide')}
                            size="sm"
                        >
                            <BookText />
                            <span>User Guide</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarGroupContent>
        </SidebarGroup>
    )
}
