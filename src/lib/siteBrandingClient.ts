import { DEFAULT_SITE_BRANDING, normalizePublicBranding, SiteBranding } from '@/lib/site-branding'

export interface SiteConfigurationPayload {
    app_name: string
    app_description: string
    primary_color: string
    secondary_color: string
    logo_base64?: string
    logo_filename?: string
    logo_content_type?: string
    favicon_base64?: string
    favicon_filename?: string
    favicon_content_type?: string
    clear_logo?: boolean
    clear_favicon?: boolean
}

export async function getPublicSiteBranding(): Promise<SiteBranding> {
    try {
        const response = await fetch('/api/site-branding', {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        })

        if (!response.ok) {
            return DEFAULT_SITE_BRANDING
        }

        const data = await response.json()
        return normalizePublicBranding(data)
    } catch {
        return DEFAULT_SITE_BRANDING
    }
}

export async function getSiteConfiguration(): Promise<SiteBranding> {
    const response = await fetch('/api/site-configuration', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    })

    if (!response.ok) {
        throw new Error('Failed to fetch site configuration')
    }

    const data = await response.json()
    return normalizePublicBranding(data)
}

export async function updateSiteConfiguration(payload: SiteConfigurationPayload): Promise<SiteBranding> {
    const response = await fetch('/api/site-configuration', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorBody = await response.json().catch(() => null)
        throw new Error(errorBody?.error || 'Failed to update site configuration')
    }

    const data = await response.json()
    return normalizePublicBranding(data)
}
