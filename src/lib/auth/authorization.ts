import { NextApiRequest } from 'next'
import { CookieService, TokenService, AccessTokenPayload } from './authentication'
import { AccountType } from '../interface'

export enum AccessLevel {
    NONE = 'none',
    VIEW = 'view',
    EDIT = 'edit',
    EXPORT = 'export'
}

type AccessMap = Record<string, unknown>

function getAccessLevel(area: string, subArea?: string, req?: NextApiRequest) {

    const accessLevel = AccessLevel.NONE
    const payload = getTokenPayload(req)
    const accessMap = getAccessMap(payload.access_level)
    if (!accessMap) return accessLevel
    if (payload.exp && payload.exp < Date.now() / 1000) return accessLevel

    const mainKey = accessMap[area]
    if (subArea) {
        const subKey = isAccessMap(mainKey) ? mainKey[subArea] : undefined
        if (subKey) return subKey
    }

    return mainKey
}

export function getAvailableAccounts( type: AccountType, req: NextApiRequest) {

    const payload = getTokenPayload(req)
    const accessMap = getAccessMap(payload.access_level)
    if (!accessMap) return []
    if (payload.exp && payload.exp < Date.now() / 1000) return []

    const mainKey = accessMap[type]
    if (!mainKey) return []
    if (mainKey === AccessLevel.NONE) return []
    if (mainKey === AccessLevel.VIEW) return ['*']
    if (mainKey === AccessLevel.EDIT) return ['*']
    if (mainKey === AccessLevel.EXPORT) return ['*']
    if (!isAccessMap(mainKey)) return []
    return Object.keys(mainKey)
}

export function getAvailableProjectCompanies(req: NextApiRequest) {
    const payload = getTokenPayload(req)
    const accessMap = getAccessMap(payload.access_level)
    if (!accessMap) return []
    if (payload.exp && payload.exp < Date.now() / 1000) return []

    const projectAccess = accessMap.projects
    if (!projectAccess) return []
    if (projectAccess === AccessLevel.NONE) return []
    if (projectAccess === AccessLevel.VIEW) return ['*']
    if (projectAccess === AccessLevel.EDIT) return ['*']
    if (projectAccess === AccessLevel.EXPORT) return ['*']
    if (!isAccessMap(projectAccess)) return []
    return Object.keys(projectAccess)
}

export function hasAdminAccess(req?: NextApiRequest) {

    const payload = getTokenPayload(req)
    if (!getAccessMap(payload.access_level)) return false
    if (payload.exp && payload.exp < Date.now() / 1000) return false

    return payload.is_admin
}

export function hasViewAccess(area: string, subArea?: string, req?: NextApiRequest) {
    const accessLevel = getAccessLevel(area, subArea, req)
    if (!accessLevel) return false
    if (accessLevel === AccessLevel.NONE) return false
    return true
}

export function hasEditAccess(area: string, subArea?: string, req?: NextApiRequest) {
    const accessLevel = getAccessLevel(area, subArea, req)
    if (accessLevel === AccessLevel.NONE) return false
    return accessLevel === AccessLevel.EDIT
}

export function hasAreaEditAccess(area: string, req?: NextApiRequest) {
    const accessLevel = getAccessLevel(area, undefined, req)
    if (accessLevel === AccessLevel.NONE) return false
    if (typeof accessLevel === 'object') return false
    return accessLevel === AccessLevel.EDIT
}

export function hasAccountAccess(type: AccountType, account: string, req: NextApiRequest) {
    const accounts = getAvailableAccounts(type, req)
    if (accounts.includes('*')) return true
    return accounts.includes(account)
}

export function hasProjectCompanyAccess(company: string, req: NextApiRequest) {
    const companies = getAvailableProjectCompanies(req)
    if (companies.includes('*')) return true
    return companies.includes(company)
}

function getTokenPayload(req?: NextApiRequest): Partial<AccessTokenPayload> {
    const token = req ?
        CookieService.extractTokenFromRequest(req) :
        CookieService.extractTokenFromPage()

    if (!token) return {}

    if (req) {
        return TokenService.verifyAccessToken(token) || {}
    }

    return decodeTokenPayload(token)
}

function decodeTokenPayload(token: string): Partial<AccessTokenPayload> {
    try {
        const payload = token.split('.')[1]
        if (!payload) return {}

        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
        const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
        const decoded = atob(padded)
        return JSON.parse(decoded) as Partial<AccessTokenPayload>
    } catch {
        return {}
    }
}

function getAccessMap(value: unknown): AccessMap | null {
    return isAccessMap(value) ? value : null
}

function isAccessMap(value: unknown): value is AccessMap {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}
