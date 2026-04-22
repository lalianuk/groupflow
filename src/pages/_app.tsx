import Head from "next/head"
import "@mantine/core/styles.css"
import '@mantine/dates/styles.css'
import { theme } from "../../theme"
import { Provider } from "react-redux"
import { MantineProvider } from "@mantine/core"
import store from "../redux/store"
import { Notifications } from "@mantine/notifications"
import '@/styles/global.css'
import { useRouter } from "next/router"
import { AuthProvider } from '@/components/auth/AuthProvider'
import ShellView from "@/components/portal/shell/shell"
import { DrawerProvider } from "@/components/portal/shell/drawerStack"
import { useEffect, useRef } from "react"
import { useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import Loading from "@/components/ui/loading"
import { SiteBrandingProvider, useSiteBranding } from '@/components/portal/site-branding/context'
import { buildFallbackFaviconDataUrl } from '@/lib/site-branding'

export default function App({ Component, pageProps }: any) {

    const checkedChart = useRef(false)

    useEffect(() => {
        if (!checkedChart.current) {
            fetch('/api/chart?init=true').then(() => {
                checkedChart.current = true
            })
        }
    }, [checkedChart])

    return (
        <Provider store={store}>
            <MantineProvider theme={theme}>
                <AuthProvider>
                    <SiteBrandingProvider>
                        <RootFrame Component={Component} pageProps={pageProps} />
                    </SiteBrandingProvider>
                </AuthProvider>
            </MantineProvider>
        </Provider>
    )
}

function RootFrame({ Component, pageProps }: { Component: any, pageProps: any }) {
    const { branding } = useSiteBranding()

    const faviconHref = branding.hasFavicon && branding.faviconUrl
        ? branding.faviconUrl
        : buildFallbackFaviconDataUrl(
            branding.appName,
            branding.primaryColor,
            branding.secondaryColor
        )

    useEffect(() => {
        if (typeof document === 'undefined') return

        const root = document.documentElement
        root.style.setProperty('--brand-primary', branding.primaryColor)
        root.style.setProperty('--brand-secondary', branding.secondaryColor)
    }, [branding.primaryColor, branding.secondaryColor])

    return (
        <>
            <Notifications style={{
                zIndex: 100000000,
                position: 'fixed',
                bottom: 50,
                right: 50
            }} />
            <Head>
                <title>{branding.appName}</title>
                <meta
                    name="viewport"
                    content="minimum-scale=1, initial-scale=1, width=device-width, user-scalable=no"
                />
                <meta name="description" content={branding.appDescription} />
                <meta name="theme-color" content={branding.primaryColor} />
                <link rel="icon" href={faviconHref} key="site-favicon" />
                <link rel="shortcut icon" href={faviconHref} key="site-shortcut-favicon" />
            </Head>
            <AppContent Component={Component} pageProps={pageProps} />
        </>
    )
}

function AppContent({ Component, pageProps }: { Component: any, pageProps: any }) {
    const router = useRouter()
    const { isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth)
    const publicRoutes = ['/login', '/']
    const shouldRedirectToLogin = !isLoading && !isAuthenticated && !publicRoutes.includes(router.pathname)
    const shouldRedirectToDashboard = !isLoading && isAuthenticated && publicRoutes.includes(router.pathname)

    useEffect(() => {
        if (shouldRedirectToLogin) {
            router.replace('/login')
        } else if (shouldRedirectToDashboard) {
            router.replace('/dashboard')
        }
    }, [router, shouldRedirectToDashboard, shouldRedirectToLogin])

    if (isLoading || shouldRedirectToLogin || shouldRedirectToDashboard) {
        return <Loading />
    }
    if (router.pathname === '/login') {
        return <Component {...pageProps} />
    }
    return (
        <DrawerProvider>
            <ShellView>
                <Component {...pageProps} />
            </ShellView>
        </DrawerProvider>
    )
}
