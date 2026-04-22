import { createSlice, PayloadAction } from '@reduxjs/toolkit'

interface AuthState {
    user: {
        id: string
        email: string
        name: string
    } | null
    name: string | null
    email: string | null
    isAuthenticated: boolean
    isLoading: boolean
    error: string | null
}

const initialState: AuthState = {
    user: null,
    name: null,
    email: null,
    isAuthenticated: false,
    isLoading: true,
    error: null
}

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setLoading: (state, action: PayloadAction<boolean>) => {
            state.isLoading = action.payload
        },
        setUser: (state, action: PayloadAction<{
            id: string
            email: string
            name: string
        } | null>) => {
            const user = action.payload
            if (user) {
                state.user = user
                state.name = user.name
                state.email = user.email
                state.isAuthenticated = true
                state.error = null
            } else {
                state.user = null
                state.name = null
                state.email = null
                state.isAuthenticated = false
            }
            state.isLoading = false
        },
        setError: (state, action: PayloadAction<string | null>) => {
            state.error = action.payload
            state.isLoading = false
        },
        reduxLogout: (state) => {
            state.user = null
            state.name = null
            state.email = null
            state.isAuthenticated = false
            state.isLoading = false
            state.error = null
        },
        clearError: (state) => {
            state.error = null
        }
    }
})

export const {
    setLoading, setUser, setError, reduxLogout, clearError
 } = authSlice.actions
export default authSlice.reducer