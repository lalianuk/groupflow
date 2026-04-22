import { NextApiRequest, NextApiResponse } from 'next'
import { CookieService, SecurityService, applySecurityHeaders } from '@/lib/auth/authentication'

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    try {

        if (req.method !== 'POST') {
            return res
                .status(405)
                .json({ success: false, message: 'Method not allowed' })
        }
        applySecurityHeaders(res)

        const accessToken = CookieService.extractTokenFromRequest(req)
        const refreshToken = CookieService.extractRefreshTokenFromRequest(req)
        if (accessToken) {
            SecurityService.blacklistToken(accessToken)
        }
        if (refreshToken) {
            SecurityService.blacklistRefreshToken(refreshToken)
        }

        CookieService.clearAuthCookies(res)

        return res.status(200).json({
            success: true,
            message: 'Logout successful'
        })

    } catch {
        return res.status(500).json({
            success: false,
            message: 'Logout failed'
        })
    }
}
