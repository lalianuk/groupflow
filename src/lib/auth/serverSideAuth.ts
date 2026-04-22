import { GetServerSidePropsContext } from 'next'
import { parse } from 'cookie'
import { TokenService } from './authentication'

export async function getServerSideAuth(context: GetServerSidePropsContext) {
    const { req } = context
    try {
        const cookies = parse(req.headers.cookie || '')
        const accessToken = cookies.accessToken
        if (!accessToken) {
            return {
                isAuthenticated: false,
                user: null
            }
        }
        const decoded = TokenService.verifyAccessToken(accessToken)
        return {
            isAuthenticated: true,
            user: decoded
        }
    } catch (error) {
        return {
            isAuthenticated: false,
            user: null
        }
    }
}

export function requireAuth(gssp?: any) {
    return async (context: GetServerSidePropsContext) => {
        const auth = await getServerSideAuth(context)
        if (!auth.isAuthenticated) {
            return {
                redirect: {
                    destination: '/login',
                    permanent: false,
                },
            }
        }
        if (gssp) {
            const result = await gssp(context)
            return {
                ...result,
                props: {
                    ...result.props,
                    user: auth.user,
                },
            }
        }
        return {
            props: {
                user: auth.user,
            },
        }
    }
}