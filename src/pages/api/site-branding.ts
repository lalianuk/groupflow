import { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import {
    buildBrandAssetUrl,
    DEFAULT_SITE_BRANDING,
    sanitizeBrandText,
    sanitizeHexColor
} from '@/lib/site-branding'

function toPublicBranding(configuration: {
    app_name: string
    app_description: string | null
    primary_color: string | null
    secondary_color: string | null
    has_logo: boolean
    logo_file: Uint8Array | null
    has_favicon: boolean
    favicon_file: Uint8Array | null
    updated_at: Date
} | null) {
    if (!configuration) {
        return DEFAULT_SITE_BRANDING
    }

    const hasCustomLogo = configuration.has_logo && Boolean(configuration.logo_file)
    const hasCustomFavicon = configuration.has_favicon && Boolean(configuration.favicon_file)
    const hasDefaultLogo = Boolean(DEFAULT_SITE_BRANDING.hasLogo && DEFAULT_SITE_BRANDING.logoUrl)
    const hasDefaultFavicon = Boolean(DEFAULT_SITE_BRANDING.hasFavicon && DEFAULT_SITE_BRANDING.faviconUrl)

    return {
        appName: sanitizeBrandText(configuration.app_name, DEFAULT_SITE_BRANDING.appName),
        appDescription: sanitizeBrandText(configuration.app_description, DEFAULT_SITE_BRANDING.appDescription),
        primaryColor: sanitizeHexColor(configuration.primary_color, DEFAULT_SITE_BRANDING.primaryColor),
        secondaryColor: sanitizeHexColor(configuration.secondary_color, DEFAULT_SITE_BRANDING.secondaryColor),
        hasLogo: hasCustomLogo || hasDefaultLogo,
        hasFavicon: hasCustomFavicon || hasDefaultFavicon,
        logoUrl: hasCustomLogo
            ? buildBrandAssetUrl('logo', configuration.updated_at)
            : (DEFAULT_SITE_BRANDING.logoUrl || null),
        faviconUrl: hasCustomFavicon
            ? buildBrandAssetUrl('favicon', configuration.updated_at)
            : (DEFAULT_SITE_BRANDING.faviconUrl || null)
    }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    try {
        const configuration = await prisma.siteConfiguration.findFirst({
            orderBy: { created_at: 'asc' },
            select: {
                app_name: true,
                app_description: true,
                primary_color: true,
                secondary_color: true,
                has_logo: true,
                logo_file: true,
                has_favicon: true,
                favicon_file: true,
                updated_at: true
            }
        })

        return res.status(200).json(toPublicBranding(configuration))
    } catch (error) {
        console.error('Error loading public site branding:', error)
        return res.status(200).json(DEFAULT_SITE_BRANDING)
    }
}
