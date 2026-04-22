import { NextApiRequest, NextApiResponse } from 'next'
import {
    TokenService,
    CookieService,
    SecurityService,
    applySecurityHeaders
} from '@/lib/auth/authentication'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method !== 'GET') {
            return res
                .status(405)
                .json({ success: false, message: 'Method not allowed' })
        }

        applySecurityHeaders(res)

        const accessToken = CookieService.extractTokenFromRequest(req)
        if (!accessToken) {
            return res.status(401).json({
                success: false,
                message: 'Access token required'
            })
        }

        if (SecurityService.isTokenBlacklisted(accessToken)) {
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: 'Token has been invalidated'
            })
        }

        const payload = TokenService.verifyAccessToken(accessToken)
        if (!payload) {
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired token'
            })
        }

        return res.status(200).json({
            success: true,
            user: {
                id: payload.id,
                email: payload.email,
                name: payload.display_name || payload.email,
                accessLevel: payload.access_level,
                isAdmin: payload.is_admin
            }
        })

    } catch {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        })
    }
}
