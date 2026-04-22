import { prisma } from '@/lib/prisma'
import { NextApiRequest, NextApiResponse } from 'next'
import {
    TokenService,
    CookieService,
    SecurityService,
    applySecurityHeaders
} from '@/lib/auth/authentication'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {

    try {
        if (req.method !== 'POST') {
            return res
                .status(405)
                .json({ success: false, message: 'Method not allowed' })
        }
        applySecurityHeaders(res)

        const refreshToken = CookieService.extractRefreshTokenFromRequest(req)
        if (!refreshToken) {
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: 'Refresh token required'
            })
        }

        if (SecurityService.isRefreshTokenBlacklisted(refreshToken)) {
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: 'Refresh token has been invalidated'
            })
        }

        let payload
        try {
            payload = TokenService.verifyRefreshToken(refreshToken)
        } catch (error) {
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: error instanceof Error ? error.message : 'Invalid refresh token'
            })
        }

        const user = await prisma.user.findUnique({
            where: { id: payload.userId },
            select: {
                id: true,
                email: true,
                display_name: true,
                is_admin: true,
                access_level: true
            }
        })
        if (!user) {
            SecurityService.blacklistRefreshToken(refreshToken)
            CookieService.clearAuthCookies(res)
            return res.status(401).json({
                success: false,
                message: 'User not found'
            })
        }

        const newAccessToken = TokenService.generateAccessToken(user)
        const newRefreshToken = TokenService.generateRefreshToken(user.id, payload.tokenVersion)

        SecurityService.blacklistRefreshToken(refreshToken)
        CookieService.setAuthCookies(res, newAccessToken, newRefreshToken)

        await prisma.user.update({
            where: { id: user.id },
            data: {
                updated_at: new Date()
            }
        })

        return res.status(200).json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                name: user.display_name,
            }
        })

    } catch (error) {
        console.error('Refresh error:', error)
        return res.status(500).json({
            success: false,
            message: 'Token refresh failed'
        })
    }
}
