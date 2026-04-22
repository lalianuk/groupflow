import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'

const MAX_FILE_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED_FILE_CONTENT_TYPE = 'application/pdf'

function isSupportedFileEntityType(value: unknown): value is 'company' | 'invoice' {
    return value === 'company' || value === 'invoice'
}

function decodeBase64Payload(value: unknown): Buffer | null {
    if (typeof value !== 'string' || value.trim().length === 0) {
        return null
    }

    try {
        return Buffer.from(value, 'base64')
    } catch {
        return null
    }
}

async function canAccessEntityFile(
    type: 'company' | 'invoice',
    id: string,
    req: NextApiRequest,
    accessKind: 'view' | 'edit'
) {
    if (type === 'company') {
        const company = await prisma.company.findUnique({
            where: { id },
            select: { id: true }
        })

        if (!company) {
            return { exists: false, allowed: false as const }
        }

        const allowed = accessKind === 'view'
            ? hasViewAccess('companies', undefined, req)
            : hasEditAccess('companies', undefined, req)

        return { exists: true, allowed }
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id },
        select: {
            id: true,
            type: true
        }
    })

    if (!invoice) {
        return { exists: false, allowed: false as const }
    }

    const area = `${invoice.type}s`
    const allowed = accessKind === 'view'
        ? hasViewAccess(area, undefined, req)
        : hasEditAccess(area, undefined, req)

    return { exists: true, allowed }
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'private, no-store')

    switch (req.method) {
        case 'GET': {
            const { type, id } = req.query
            if (!isSupportedFileEntityType(type) || typeof id !== 'string' || id.trim().length === 0) {
                return res.status(400).json({error: 'Missing or invalid type or id', message: 'Missing or invalid type or id'})
            }
            try {
                const access = await canAccessEntityFile(type, id, req, 'view')
                if (!access.exists) {
                    return res.status(404).json({error: 'File not found', message: 'File not found'})
                }
                if (!access.allowed) {
                    return res.status(401).json({error: 'Unauthorized', message: 'Unauthorized'})
                }

                let file
                if (type === 'company') {
                    file = await prisma.company.findUnique({
                        where: {id: id as string},
                        select: {file: true}
                    })
                } else if (type === 'invoice') {
                    file = await prisma.invoice.findUnique({
                        where: {id: id as string},
                        select: {file: true}
                    })
                }
                if (!file?.file) {
                    return res.status(404).json({error: 'File not found', message: 'File not found'})
                }
                const base64File = Buffer.from(file.file).toString('base64')
                return res.status(200).json({file: base64File, contentType: ALLOWED_FILE_CONTENT_TYPE})
            } catch (error) {
                console.error('Error fetching file:', error)
                return res.status(500).json({error: 'Failed to fetch file', message: 'Failed to fetch file'})
            }
        }
        case 'POST': {
            const { type, id, file, contentType } = req.body || {}
            if (!isSupportedFileEntityType(type) || typeof id !== 'string' || id.trim().length === 0 || !file) {
                return res.status(400).json({error: 'Missing type, id or file', message: 'Missing type, id or file'})
            }

            if (contentType !== ALLOWED_FILE_CONTENT_TYPE) {
                return res.status(400).json({error: 'Only PDF uploads are supported', message: 'Only PDF uploads are supported'})
            }

            const fileBuffer = decodeBase64Payload(file)
            if (!fileBuffer || fileBuffer.length === 0) {
                return res.status(400).json({error: 'Invalid file payload', message: 'Invalid file payload'})
            }

            if (fileBuffer.length > MAX_FILE_UPLOAD_BYTES) {
                return res.status(413).json({error: 'Files must be 5 MB or smaller', message: 'Files must be 5 MB or smaller'})
            }

            try {
                const access = await canAccessEntityFile(type, id, req, 'edit')
                if (!access.exists) {
                    return res.status(404).json({error: 'File not found', message: 'File not found'})
                }
                if (!access.allowed) {
                    return res.status(401).json({error: 'Unauthorized', message: 'Unauthorized'})
                }

                if (type === 'company') {
                    await prisma.company.update({
                        where: {id},
                        data: {
                            file: fileBuffer,
                            has_file: true
                        }
                    })
                } else {
                    await prisma.invoice.update({
                        where: {id},
                        data: {
                            file: fileBuffer,
                            has_file: true
                        }
                    })
                }

                return res.status(200).json({success: 'File uploaded'})
            } catch (error) {
                console.error('Error uploading file:', error)
                return res.status(500).json({error: 'Failed to upload file', message: 'Failed to upload file'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export const config = {
    api: {
        bodyParser: {
            sizeLimit: '8mb'
        }
    }
}

export default withAuthentication(handler)
