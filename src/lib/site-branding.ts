export type BrandingAssetType = 'logo' | 'favicon'

export const MAX_BRANDING_ASSET_BYTES = 1024 * 1024
export const ALLOWED_BRANDING_ASSET_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/svg+xml',
    'image/x-icon',
    'image/vnd.microsoft.icon'
] as const
export const BRANDING_ASSET_ACCEPT_ATTRIBUTE = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/svg+xml',
    'image/x-icon',
    '.ico'
].join(',')

export interface SiteBranding {
    appName: string
    appDescription: string
    primaryColor: string
    secondaryColor: string
    hasLogo: boolean
    hasFavicon: boolean
    logoUrl: string | null
    faviconUrl: string | null
}

export const DEFAULT_SITE_BRANDING: SiteBranding = {
    appName: 'GroupFlow',
    appDescription: 'Open-source ERP for group operations, finance, and workflow management.',
    primaryColor: '#0f766e',
    secondaryColor: '#334155',
    hasLogo: true,
    hasFavicon: false,
    logoUrl: '/images/logo.png',
    faviconUrl: null
}

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/

export function sanitizeHexColor(value: unknown, fallback: string): string {
    if (typeof value !== 'string') return fallback

    const trimmed = value.trim()
    if (!HEX_COLOR_REGEX.test(trimmed)) return fallback

    return trimmed.toLowerCase()
}

export function sanitizeBrandText(value: unknown, fallback: string): string {
    if (typeof value !== 'string') return fallback

    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : fallback
}

export function buildBrandAssetUrl(type: BrandingAssetType, updatedAt?: string | Date | null): string {
    let url = `/api/site-branding/asset?type=${type}`

    if (updatedAt) {
        const timestamp = new Date(updatedAt).getTime()
        if (Number.isFinite(timestamp)) {
            url += `&v=${timestamp}`
        }
    }

    return url
}

export function getBrandInitial(appName: string): string {
    const trimmed = appName.trim()
    return trimmed.length > 0 ? trimmed.charAt(0).toUpperCase() : 'A'
}

export function buildFallbackFaviconDataUrl(
    appName: string,
    primaryColor: string,
    secondaryColor: string
): string {
    const initial = getBrandInitial(appName)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primaryColor}" /><stop offset="100%" stop-color="${secondaryColor}" /></linearGradient></defs><rect x="0" y="0" width="64" height="64" rx="14" fill="url(#g)"/><text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="30" fill="#ffffff">${initial}</text></svg>`

    return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function getImageMimeType(filename: string | null | undefined, fallback: string): string {
    if (!filename) return fallback

    const ext = filename.split('.').pop()?.toLowerCase()
    if (!ext) return fallback

    if (ext === 'png') return 'image/png'
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
    if (ext === 'gif') return 'image/gif'
    if (ext === 'webp') return 'image/webp'
    if (ext === 'svg') return 'image/svg+xml'
    if (ext === 'ico') return 'image/x-icon'

    return fallback
}

export function isAllowedBrandingAssetMimeType(value: unknown): value is (typeof ALLOWED_BRANDING_ASSET_MIME_TYPES)[number] {
    return typeof value === 'string'
        && ALLOWED_BRANDING_ASSET_MIME_TYPES.includes(value.toLowerCase() as (typeof ALLOWED_BRANDING_ASSET_MIME_TYPES)[number])
}

export function sanitizeAssetFilename(value: unknown, fallback: string): string {
    if (typeof value !== 'string') return fallback

    const sanitized = value
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .replace(/-+/g, '-')

    if (!sanitized) return fallback

    return sanitized.slice(0, 128)
}

export function normalizePublicBranding(
    value: Partial<SiteBranding> | null | undefined
): SiteBranding {
    return {
        appName: sanitizeBrandText(value?.appName, DEFAULT_SITE_BRANDING.appName),
        appDescription: sanitizeBrandText(value?.appDescription, DEFAULT_SITE_BRANDING.appDescription),
        primaryColor: sanitizeHexColor(value?.primaryColor, DEFAULT_SITE_BRANDING.primaryColor),
        secondaryColor: sanitizeHexColor(value?.secondaryColor, DEFAULT_SITE_BRANDING.secondaryColor),
        hasLogo: Boolean(value?.hasLogo && value?.logoUrl),
        hasFavicon: Boolean(value?.hasFavicon && value?.faviconUrl),
        logoUrl: value?.logoUrl || null,
        faviconUrl: value?.faviconUrl || null
    }
}
