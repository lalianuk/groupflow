import { useEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { reduxLogout, setUser, setLoading, setError } from '@/redux/authSlice'
import { ensureAuthenticated, refreshToken } from '@/lib/IO'

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const dispatch = useDispatch()
    const isLoading = useRef(false)

    useEffect(() => {
        const initializeAuth = async () => {
            if (isLoading.current) return
            isLoading.current = true
            try {
                dispatch(setLoading(true))
                const user = await ensureAuthenticated()
                dispatch(setUser(user))
            } catch {
                dispatch(setError('Authentication failed'))
            }
            isLoading.current = false
        }
        initializeAuth()
    }, [dispatch])

    useEffect(() => {
        const refreshInterval = setInterval(async () => {
            try {
                const user = await refreshToken()
                if (user) {
                    dispatch(setUser(user))
                } else {
                    dispatch(reduxLogout())
                }
            } catch {
                dispatch(reduxLogout())
            }
        }, 14 * 60 * 1000)

        return () => clearInterval(refreshInterval)
    }, [dispatch])

    return <>{children}</>
}