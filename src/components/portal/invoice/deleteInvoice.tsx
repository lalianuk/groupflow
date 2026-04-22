import { useState, useMemo, useEffect, useRef } from "react"
import { useDispatch, useSelector } from "react-redux"
import { RootState } from "@/redux/store"
import { dataStore } from "@/redux/dataSlice"
import { Button, Stack, Text, Box, Group } from "@mantine/core"
import { deleteInvoice, getInvoiceList } from "@/lib/IO"
import { currencyTypes, invoiceStruct } from "@/lib/interface"
import Loading from "@/components/ui/loading"
import { AlertTriangle, Trash2, Calendar, Receipt, FileText, DollarSign } from 'lucide-react'
import { currencyFormatter } from "@/lib/utils"

interface Props {
    invoiceId?: string
    invoice?: invoiceStruct
    refresh: () => void
    close: () => void
}

const formatter = currencyFormatter(currencyTypes.AED)

export default function DeleteInvoice({ invoiceId, invoice: initialInvoice, refresh, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        sales: false,
        purchases: false,
    })

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (!sales.didFetch && !fetchingRef.current.sales) {
            fetchingRef.current.sales = true
            getInvoiceList('sale').then((data) => {
                dispatch(dataStore.setSales(data))
                fetchingRef.current.sales = false
            })
        }
        if (!purchases.didFetch && !fetchingRef.current.purchases) {
            fetchingRef.current.purchases = true
            getInvoiceList('purchase').then((data) => {
                dispatch(dataStore.setPurchases(data))
                fetchingRef.current.purchases = false
            })
        }
    }, [sales.didFetch, purchases.didFetch, fetchingRef, dispatch])

    const invoice = useMemo(() => {
        if (invoiceId) {
            return [...sales.data, ...purchases.data].find(i => i.id === invoiceId) || initialInvoice
        }
        return initialInvoice
    }, [invoiceId, initialInvoice, sales, purchases])

    if (!invoice) return null

    const handleDelete = async () => {
        try {
            setLoading(true)
            await deleteInvoice(invoice.type, invoice.id)
            refresh()
            close()
        } catch (error) {
            console.error('Error deleting invoice:', error)
        } finally {
            setLoading(false)
        }
    }

    if (!sales.didFetch || !purchases.didFetch || fetchingRef.current.sales || fetchingRef.current.purchases) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <AlertTriangle size={24} className="text-red-500" />
                    <Text size="xl" fw={700}>Delete Invoice</Text>
                </Group>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md">
                    <Group gap="xs">
                        <Receipt size={16} className="text-muted-foreground" />
                        <Text>Invoice Number: {invoice.number}</Text>
                    </Group>

                    <Group gap="xs">
                        <DollarSign size={16} className="text-muted-foreground" />
                        <Text>Amount: {formatter.format(invoice.amount)}</Text>
                    </Group>

                    <Group gap="xs">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Text>Date: {new Date(invoice.date).toISOString().split('T')[0]}</Text>
                    </Group>

                    <Group gap="xs">
                        <FileText size={16} className="text-muted-foreground" />
                        <Text>Description: {invoice.item}</Text>
                    </Group>
                </Stack>
            </Box>

            <Box
                className="bg-white rounded-lg p-4"
                style={{ border: '1px solid var(--mantine-color-gray-2)' }}
            >
                <Stack gap="md" align="center">
                    <Text size="sm" c="dimmed" ta="center" maw={400}>
                        This action cannot be undone. Please confirm that you want to delete this invoice.
                    </Text>

                    <Button
                        onClick={handleDelete}
                        loading={loading}
                        disabled={loading}
                        variant="filled"
                        radius="md"
                        color="red"
                        leftSection={<Trash2 size={16} />}
                    >
                        Delete Invoice
                    </Button>
                </Stack>
            </Box>
        </Stack>
    )
}