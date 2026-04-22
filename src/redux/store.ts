import { configureStore } from '@reduxjs/toolkit'
import authReducer from './authSlice'
import balanceReducer from './balanceSlice'
import dataReducer from './dataSlice'

const store = configureStore({
    reducer: {
        auth: authReducer,
        balance: balanceReducer,
        data: dataReducer
    },
})

export default store
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch