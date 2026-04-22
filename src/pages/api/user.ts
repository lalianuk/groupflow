import { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { hasAdminAccess } from '@/lib/auth/authorization'
import { withAuthentication } from '@/lib/auth/authentication'

const UserCreateSchema = z.object({
    email: z.string().email('Invalid email format'),
    display_name: z.string().min(1, 'Display name is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    is_admin: z.boolean().default(false),
    access_level: z.any().default({})
})

const UserUpdateSchema = z.object({
    id: z.string(),
    display_name: z.string().min(1, 'Display name is required').optional(),
    is_admin: z.boolean().optional(),
    access_level: z.any().optional()
})

const PasswordChangeSchema = z.object({
    id: z.string(),
    password: z.string().min(6, 'Password must be at least 6 characters')
})

async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method === 'GET') {
            if (!hasAdminAccess(req)) {
                return res.status(403).json({ success: false, message: 'Access denied' })
            }

            const users = await prisma.user.findMany({
                select: {
                    id: true,
                    email: true,
                    display_name: true,
                    last_sign_in_at: true,
                    created_at: true,
                    updated_at: true,
                    is_admin: true,
                    access_level: true
                }
            })

            return res.status(200).json({ success: true, users })
        }

        if (req.method === 'POST') {
            if (!hasAdminAccess(req)) {
                return res.status(403).json({ success: false, message: 'Access denied' })
            }

            const validationResult = UserCreateSchema.safeParse(req.body)
            if (!validationResult.success) {
                return res.status(400).json({
                    success: false,
                    message: validationResult.error.errors[0]?.message || 'Invalid request data'
                })
            }

            const { email, display_name, password, is_admin, access_level } = validationResult.data

            const existingUser = await prisma.user.findUnique({
                where: { email: email.toLowerCase() }
            })

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: 'User with this email already exists'
                })
            }

            const hashedPassword = await bcrypt.hash(password, 12)

            const user = await prisma.user.create({
                data: {
                    email: email.toLowerCase(),
                    display_name,
                    encrypted_password: hashedPassword,
                    is_admin,
                    access_level,
                    last_sign_in_at: new Date(),
                    created_at: new Date(),
                    updated_at: new Date()
                },
                select: {
                    id: true,
                    email: true,
                    display_name: true,
                    last_sign_in_at: true,
                    created_at: true,
                    updated_at: true,
                    is_admin: true,
                    access_level: true
                }
            })

            return res.status(201).json({ success: true, user })
        }

        if (req.method === 'PUT') {
            if (!hasAdminAccess(req)) {
                return res.status(403).json({ success: false, message: 'Access denied' })
            }

            if (req.body.type === 'password') {
                const validationResult = PasswordChangeSchema.safeParse(req.body)
                if (!validationResult.success) {
                    return res.status(400).json({
                        success: false,
                        message: validationResult.error.errors[0]?.message || 'Invalid request data'
                    })
                }

                const { id, password } = validationResult.data
                const hashedPassword = await bcrypt.hash(password, 12)

                await prisma.user.update({
                    where: { id },
                    data: {
                        encrypted_password: hashedPassword,
                        updated_at: new Date()
                    }
                })

                return res.status(200).json({ success: true, message: 'Password updated successfully' })
            } else {
                const validationResult = UserUpdateSchema.safeParse(req.body)
                if (!validationResult.success) {
                    return res.status(400).json({
                        success: false,
                        message: validationResult.error.errors[0]?.message || 'Invalid request data'
                    })
                }

                const { id, ...updateData } = validationResult.data

                const user = await prisma.user.update({
                    where: { id },
                    data: {
                        ...updateData,
                        updated_at: new Date()
                    },
                    select: {
                        id: true,
                        email: true,
                        display_name: true,
                        last_sign_in_at: true,
                        created_at: true,
                        updated_at: true,
                        is_admin: true,
                        access_level: true
                    }
                })

                return res.status(200).json({ success: true, user })
            }
        }

        if (req.method === 'DELETE') {
            if (!hasAdminAccess(req)) {
                return res.status(403).json({ success: false, message: 'Access denied' })
            }

            const { id } = req.body

            if (!id) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                })
            }

            await prisma.user.delete({
                where: { id }
            })

            return res.status(200).json({ success: true, message: 'User deleted successfully' })
        }

        return res.status(405).json({ success: false, message: 'Method not allowed' })

    } catch (error) {
        console.error('Users API error:', error)
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        })
    }
}

export default withAuthentication(handler)
