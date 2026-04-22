import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_SITE_BRANDING, SiteBranding } from '@/lib/site-branding'
import { getPublicSiteBranding } from '@/lib/siteBrandingClient'

interface SiteBrandingContextValue {
    branding: SiteBranding
    isLoading: boolean
    refresh: () => Promise<void>
}

const SiteBrandingContext = createContext<SiteBrandingContextValue | null>(null)

export function SiteBrandingProvider({ children }: { children: React.ReactNode }) {
    const [branding, setBranding] = useState<SiteBranding>(DEFAULT_SITE_BRANDING)
    const [isLoading, setIsLoading] = useState(true)

    const refresh = useCallback(async () => {
        setIsLoading(true)
        const siteBranding = await getPublicSiteBranding()
        setBranding(siteBranding)
        setIsLoading(false)
    }, [])

    useEffect(() => {
        refresh()
    }, [refresh])

    const value = useMemo(() => ({ branding, isLoading, refresh }), [branding, isLoading, refresh])

    return (
        <SiteBrandingContext.Provider value={value}>
            {children}
        </SiteBrandingContext.Provider>
    )
}

export function useSiteBranding() {
    const context = useContext(SiteBrandingContext)

    if (!context) {
        throw new Error('useSiteBranding must be used within SiteBrandingProvider')
    }

    return context
}
