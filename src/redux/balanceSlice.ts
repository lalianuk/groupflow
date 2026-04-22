import { currencyTypes } from '@/lib/interface'
import { createSlice } from '@reduxjs/toolkit'

type BalanceState = Record<currencyTypes, Record<string, number>>

const initialState: BalanceState = {
    [currencyTypes.AED]: {},
    [currencyTypes.BGN]: {},
    [currencyTypes.EUR]: {},
    [currencyTypes.USD]: {}
}

const balanceSlice = createSlice({
    name: 'balance',
    initialState,
    reducers: {
        addBalance: (state, action) => {
            const {
                balance, account, currency
            }: {
                balance: number, account: string, currency: currencyTypes
            } = action.payload
            if (!state[currency]) {
                state[currency] = {}
            }
            state[currency][account] = balance
        }
    },
})

export const { addBalance } = balanceSlice.actions
export default balanceSlice.reducer