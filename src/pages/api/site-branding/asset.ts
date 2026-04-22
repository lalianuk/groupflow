import { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { getImageMimeType } from '@/lib/site-branding'

type AssetKind = 'logo' | 'favicon'

function isAssetType(value: unknown): value is AssetKind {
    return value === 'logo' || value === 'favicon'
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const type = Array.isArray(req.query.type) ? req.query.type[0] : req.query.type
    if (!isAssetType(type)) {
        return res.status(400).json({ error: 'Invalid asset type' })
    }

    try {
        const configuration = await prisma.siteConfiguration.findFirst({
            orderBy: { created_at: 'asc' },
            select: {
                has_logo: true,
                logo_file: true,
                logo_filename: true,
                has_favicon: true,
                favicon_file: true,
                favicon_filename: true
            }
        })

        if (!configuration) {
            return res.status(404).json({ error: 'Asset not found' })
        }

        const isLogo = type === 'logo'
        const file = isLogo ? configuration.logo_file : configuration.favicon_file
        const filename = isLogo ? configuration.logo_filename : configuration.favicon_filename
        const isAvailable = isLogo ? configuration.has_logo : configuration.has_favicon

        if (!isAvailable || !file) {
            return res.status(404).json({ error: 'Asset not found' })
        }

        const contentType = getImageMimeType(
            filename,
            isLogo ? 'image/png' : 'image/x-icon'
        )

        res.setHeader('Content-Type', contentType)
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400')
        return res.status(200).send(Buffer.from(file))
    } catch (error) {
        console.error('Error loading site branding asset:', error)
        return res.status(500).json({ error: 'Failed to load asset' })
    }
}
