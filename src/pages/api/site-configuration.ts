import { NextApiRequest, NextApiResponse } from 'next'
import { withAuthentication } from '@/lib/auth/authentication'
import { hasAdminAccess } from '@/lib/auth/authorization'
import { prisma } from '@/lib/prisma'
import {
    sanitizeAssetFilename,
    buildBrandAssetUrl,
    DEFAULT_SITE_BRANDING,
    isAllowedBrandingAssetMimeType,
    MAX_BRANDING_ASSET_BYTES,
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
}) {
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

function decodeBase64File(value: unknown): Buffer | null {
    if (typeof value !== 'string' || value.trim().length === 0) {
        return null
    }

    const payload = value.includes(',') ? value.split(',').pop() : value
    if (!payload) return null

    try {
        return Buffer.from(payload, 'base64')
    } catch {
        return null
    }
}

function parseBrandingAssetInput(
    base64Value: unknown,
    filenameValue: unknown,
    contentTypeValue: unknown,
    fallbackFilename: string,
    label: string
) {
    if (base64Value === undefined) {
        return null
    }

    if (!isAllowedBrandingAssetMimeType(contentTypeValue)) {
        throw new Error(`${label} must be a PNG, JPEG, WebP, SVG, or ICO file`)
    }

    const buffer = decodeBase64File(base64Value)
    if (!buffer || buffer.length === 0) {
        throw new Error(`Invalid ${label.toLowerCase()} payload`)
    }

    if (buffer.length > MAX_BRANDING_ASSET_BYTES) {
        throw new Error(`${label} must be 1 MB or smaller`)
    }

    return {
        buffer,
        filename: sanitizeAssetFilename(filenameValue, fallbackFilename)
    }
}

async function ensureSiteConfiguration() {
    const existing = await prisma.siteConfiguration.findFirst({
        orderBy: { created_at: 'asc' },
        select: {
            id: true,
            app_name: true,
            app_description: true,
            primary_color: true,
            secondary_color: true
        }
    })

    if (existing) return existing

    return prisma.siteConfiguration.create({
        data: {
            app_name: DEFAULT_SITE_BRANDING.appName,
            app_description: DEFAULT_SITE_BRANDING.appDescription,
            primary_color: DEFAULT_SITE_BRANDING.primaryColor,
            secondary_color: DEFAULT_SITE_BRANDING.secondaryColor
        },
        select: {
            id: true,
            app_name: true,
            app_description: true,
            primary_color: true,
            secondary_color: true
        }
    })
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!hasAdminAccess(req)) {
        return res.status(403).json({ error: 'Unauthorized' })
    }

    switch (req.method) {
        case 'GET': {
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

                if (!configuration) {
                    return res.status(200).json(DEFAULT_SITE_BRANDING)
                }

                return res.status(200).json(toPublicBranding(configuration))
            } catch (error) {
                console.error('Error loading site configuration:', error)
                return res.status(500).json({ error: 'Failed to load site configuration' })
            }
        }

        case 'PATCH': {
            try {
                const existing = await ensureSiteConfiguration()

                const {
                    app_name,
                    app_description,
                    primary_color,
                    secondary_color,
                    logo_base64,
                    logo_filename,
                    logo_content_type,
                    favicon_base64,
                    favicon_filename,
                    favicon_content_type,
                    clear_logo,
                    clear_favicon
                } = req.body || {}

                const nextPrimary = sanitizeHexColor(primary_color, existing.primary_color || DEFAULT_SITE_BRANDING.primaryColor)
                const nextSecondary = sanitizeHexColor(secondary_color, existing.secondary_color || DEFAULT_SITE_BRANDING.secondaryColor)

                const updateData: any = {
                    primary_color: nextPrimary,
                    secondary_color: nextSecondary
                }

                if (app_name !== undefined) {
                    updateData.app_name = sanitizeBrandText(app_name, DEFAULT_SITE_BRANDING.appName)
                }

                if (app_description !== undefined) {
                    updateData.app_description = sanitizeBrandText(app_description, DEFAULT_SITE_BRANDING.appDescription)
                }

                if (clear_logo) {
                    updateData.logo_file = null
                    updateData.logo_filename = null
                    updateData.has_logo = false
                }

                if (clear_favicon) {
                    updateData.favicon_file = null
                    updateData.favicon_filename = null
                    updateData.has_favicon = false
                }

                const logoAsset = parseBrandingAssetInput(
                    logo_base64,
                    logo_filename,
                    logo_content_type,
                    'logo.png',
                    'Logo'
                )
                if (logoAsset) {
                    updateData.logo_file = logoAsset.buffer
                    updateData.logo_filename = logoAsset.filename
                    updateData.has_logo = true
                }

                const faviconAsset = parseBrandingAssetInput(
                    favicon_base64,
                    favicon_filename,
                    favicon_content_type,
                    'favicon.ico',
                    'Favicon'
                )
                if (faviconAsset) {
                    updateData.favicon_file = faviconAsset.buffer
                    updateData.favicon_filename = faviconAsset.filename
                    updateData.has_favicon = true
                }

                const updated = await prisma.siteConfiguration.update({
                    where: { id: existing.id },
                    data: updateData,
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

                return res.status(200).json(toPublicBranding(updated))
            } catch (error) {
                console.error('Error updating site configuration:', error)
                return res.status(500).json({ error: 'Failed to update site configuration' })
            }
        }

        default:
            return res.status(405).json({ error: 'Method not allowed' })
    }
}

export const config = {
    api: {
        bodyParser: {
            sizeLimit: '10mb'
        }
    }
}

export default withAuthentication(handler)
