import jwt, { JsonWebTokenError } from 'jsonwebtoken'
import { NextApiRequest, NextApiResponse } from 'next'
import { parse, serialize } from 'cookie'
import { JsonValue } from '@prisma/client/runtime/library'

export interface AccessTokenPayload {
    id: string
    email: string
    display_name?: string
    is_admin: boolean
    access_level: JsonValue
    exp?: number
    iat?: number
}

export interface RefreshTokenPayload {
    userId: string
    tokenVersion: number
    exp?: number
    iat?: number
}

function getJWTSecrets() {

    if (typeof window !== 'undefined') {
        return { JWT_SECRET: null, JWT_REFRESH_SECRET: null }
    }

    const JWT_SECRET = process.env.JWT_SECRET
    const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET

    if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
        throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set in environment variables')
    }

    return {
        JWT_SECRET: JWT_SECRET!,
        JWT_REFRESH_SECRET: JWT_REFRESH_SECRET!
    }
}

export class TokenService {

    static generateAccessToken(
        user: {id: string, email: string, display_name?: string, is_admin: boolean, access_level: JsonValue}
    ) {
        const { JWT_SECRET } = getJWTSecrets()
        if (!JWT_SECRET) throw new Error('JWT_SECRET not found')

        return jwt.sign(user, JWT_SECRET, {
            expiresIn: '15m',
            algorithm: 'HS256'
        })
    }

    static generateRefreshToken(userId: string, tokenVersion: number = 0) {

        const { JWT_REFRESH_SECRET } = getJWTSecrets()
        if (!JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET not found')

        const payload = { userId, tokenVersion}
        return jwt.sign(payload, JWT_REFRESH_SECRET!, {
            expiresIn: '7d',
            algorithm: 'HS256'
        })
    }

    static verifyAccessToken(token: string) {

        const { JWT_SECRET } = getJWTSecrets()
        if (!JWT_SECRET) throw new Error('JWT_SECRET not found')

        try {
            const decoded = jwt.verify(token, JWT_SECRET, {
                algorithms: ['HS256']
            })

            if (!decoded || typeof decoded === 'string') {
                return null
            }

            return decoded as AccessTokenPayload
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                return null
            }
            if (error instanceof jwt.JsonWebTokenError) {
                return null
            }
            return null
        }
    }

    static verifyRefreshToken(token: string) {

        const { JWT_REFRESH_SECRET } = getJWTSecrets()
        if (!JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET not found')

        try {
            const decoded = jwt.verify(token, JWT_REFRESH_SECRET, {
                algorithms: ['HS256']
            }) as RefreshTokenPayload

            if (!decoded.userId || decoded.tokenVersion === undefined) {
                throw new Error('Invalid refresh token')
            }

            return decoded
        } catch (error) {
            if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid refresh token')
            }
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Refresh token expired')
            }
            throw new Error('Refresh token verification failed')
        }
    }
}

export class CookieService {

    static shouldUseSecureCookies() {
        return process.env.NODE_ENV === 'production'
    }

    static getSecureOptions(maxAge?: number, httpOnly: boolean = true) {
        return {
            httpOnly: httpOnly,
            secure: this.shouldUseSecureCookies(),
            sameSite: 'strict' as const,
            path: '/',
            maxAge: maxAge || 60 * 60 * 24 * 7
        }
    }

    static setAuthCookies(res: NextApiResponse, accessToken: string, refreshToken: string): void {
        const refreshOptions = this.getSecureOptions(60 * 60 * 24 * 7, true)
        const accessOptions = this.getSecureOptions(60 * 15, false)
        res.setHeader('Set-Cookie', [
            serialize('refreshToken', refreshToken, refreshOptions),
            serialize('accessToken', accessToken, accessOptions)
        ])
    }

    static clearAuthCookies(res: NextApiResponse): void {
        const expiredOptions = { ...this.getSecureOptions(), maxAge: 0 }
        res.setHeader('Set-Cookie', [
            serialize('refreshToken', '', expiredOptions),
            serialize('accessToken', '', expiredOptions)
        ])
    }

    static extractTokenFromRequest(req: NextApiRequest): string | null {

        const authHeader = req.headers.authorization
        if (authHeader?.startsWith('Bearer ')) {
            return authHeader.substring(7)
        }
        if (req.headers.cookie) {
            const cookies = parse(req.headers.cookie)
            return cookies.accessToken || null
        }
        return null
    }

    static extractTokenFromPage() {
        if (typeof document === 'undefined') return null

        let accessToken = null
        const value = `; ${document.cookie}`
        const parts = value.split(`; accessToken=`)
        if (parts.length === 2) accessToken = parts.pop()?.split(';').shift() || null
        return accessToken
    }

    static extractRefreshTokenFromRequest(req: NextApiRequest): string | null {
        if (req.headers.cookie) {
            const cookies = parse(req.headers.cookie)
            return cookies.refreshToken || null
        }
        return null
    }
}

const loginAttempts = new Map<string, { count: number; lastAttempt: number }>()
const blacklistedTokens = new Set<string>()
const blacklistedRefreshTokens = new Set<string>()

function trimTokenSet(tokens: Set<string>, maxSize: number = 1000, retainedSize: number = 500) {
    if (tokens.size <= maxSize) return

    const items = Array.from(tokens)
    tokens.clear()
    items.slice(-retainedSize).forEach(token => tokens.add(token))
}

export class SecurityService {

    static checkRateLimit(email: string): boolean {
        const now = Date.now()
        const attempt = loginAttempts.get(email.toLowerCase())

        if (!attempt) return true

        if (now - attempt.lastAttempt > 15 * 60 * 1000) {
            loginAttempts.delete(email.toLowerCase())
            return true
        }

        return attempt.count < 5
    }

    static recordFailedAttempt(email: string): void {
        const now = Date.now()
        const key = email.toLowerCase()
        const current = loginAttempts.get(key)

        loginAttempts.set(key, {
            count: current ? current.count + 1 : 1,
            lastAttempt: now
        })
    }

    static recordSuccessfulLogin(email: string): void {
        loginAttempts.delete(email.toLowerCase())
    }

    static blacklistToken(token: string): void {
        blacklistedTokens.add(token)
        trimTokenSet(blacklistedTokens)
    }

    static isTokenBlacklisted(token: string): boolean {
        return blacklistedTokens.has(token)
    }

    static blacklistRefreshToken(token: string): void {
        blacklistedRefreshTokens.add(token)
        trimTokenSet(blacklistedRefreshTokens)
    }

    static isRefreshTokenBlacklisted(token: string): boolean {
        return blacklistedRefreshTokens.has(token)
    }
}

export function applySecurityHeaders(res: NextApiResponse): void {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('X-XSS-Protection', '1; mode=block')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    }
}

export function withAuthentication(
    handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void
) {
    return async (req: NextApiRequest, res: NextApiResponse) => {

        if (!['POST', 'GET', 'PATCH', 'PUT', 'DELETE'].includes(req.method || '')) {
            return res.status(405).json({ success: false, message: 'Method not allowed' })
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
                message: 'Invalid token'
            })
        }
        return handler(req, res)
    }
}
