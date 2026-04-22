import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { NextApiRequest, NextApiResponse } from 'next'
import { TokenService, CookieService, SecurityService, applySecurityHeaders } from '@/lib/auth/authentication'
import { z } from 'zod'

const LoginSchema = z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(1, 'Password is required')
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {

        if (req.method !== 'POST') {
            return res
                .status(405)
                .json({ success: false, message: 'Method not allowed' })
        }
        applySecurityHeaders(res)

        const validationResult = LoginSchema.safeParse(req.body)
        if (!validationResult.success) {
            return res.status(400).json({
                success: false,
                message: validationResult.error.errors[0]?.message || 'Invalid request data'
            })
        }
        const { email, password } = validationResult.data

        if (!SecurityService.checkRateLimit(email)) {
            return res.status(429).json({
                success: false,
                message: 'Too many failed attempts. Please try again in 15 minutes.'
            })
        }

        const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase() },
            select: {
                id: true,
                email: true,
                encrypted_password: true,
                display_name: true,
                is_admin: true,
                access_level: true
            }
        })

        if (!user || !user.email || !user.encrypted_password) {
            SecurityService.recordFailedAttempt(email)
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            })
        }

        const isValidPassword = await bcrypt.compare(password, user.encrypted_password)
        if (!isValidPassword) {
            SecurityService.recordFailedAttempt(email)
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            })
        }

        SecurityService.recordSuccessfulLogin(email)

        const { encrypted_password, ...userData } = user
        const accessToken = TokenService.generateAccessToken(userData)
        const refreshToken = TokenService.generateRefreshToken(user.id)
        CookieService.setAuthCookies(res, accessToken, refreshToken)

        await prisma.user.update({
            where: { id: user.id },
            data: {
                last_sign_in_at: new Date(),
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
        console.error('Login error:', error)
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        })
    }
}
