import { RootState } from "../redux/store"
import { useEffect } from "react"
import { useSelector } from "react-redux"
import { useRouter } from "next/router"

export default function IndexPage() {
    const router = useRouter()
    const { isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth)

    useEffect(() => {
        if (!isLoading) {
            if (isAuthenticated) {
                router.push('/dashboard')
            } else {
                router.push('/login')
            }
        }
    }, [isAuthenticated, isLoading, router])

    return null
}