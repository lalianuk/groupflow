import React from "react"
import { usePathname } from "next/navigation"
import { Separator } from "@/components/ui/separator"
import { AppSidebar } from "@/components/portal/shell/sidebar"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import {
    Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator
} from "@/components/ui/breadcrumb"

export default function ShellView({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const isGuidePage = pathname === "/guide"

    return (
        <SidebarProvider>
            <AppSidebar />
            <SidebarInset style={{ overflow: "hidden" }}>
                {!isGuidePage && (
                    <header className="flex h-16 shrink-0 items-center gap-2">
                        <div className="flex items-center gap-2 px-4">
                            <SidebarTrigger className="-ml-1" />
                            <Separator orientation="vertical" className="h-4" />
                            <Breadcrumb>
                                <BreadcrumbList>
                                    {pathname.split('/').slice(1).map((path, index, array) => (
                                        <React.Fragment key={path}>
                                            <BreadcrumbItem>
                                                <BreadcrumbPage>
                                                    {path.split('-').map(word =>
                                                        word.charAt(0).toUpperCase() + word.slice(1)
                                                    ).join(' ')}
                                                </BreadcrumbPage>
                                            </BreadcrumbItem>
                                            {index < array.length - 1 && (
                                                <BreadcrumbSeparator />
                                            )}
                                        </React.Fragment>
                                    ))}
                                </BreadcrumbList>
                            </Breadcrumb>
                        </div>
                    </header>
                )}
                {children}
            </SidebarInset>
        </SidebarProvider>
    )
}
