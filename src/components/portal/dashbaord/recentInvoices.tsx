import { useMemo, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { Paper, Stack, Group, Text, Box, Table } from '@mantine/core'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import InvoiceView from '@/components/portal/invoice/invoiceView'
import { dataStore } from '@/redux/dataSlice'
import { numberFormatter } from '@/lib/utils'
import { invoiceStatusTypes } from '@/lib/interface'
import { generateInvoicePDF } from '@/lib/pdfExport/invoicePDF'
import { getCompanyList, getInvoiceList, getProjectList } from '@/lib/IO'

export default function RecentInvoicesCard({ type }: { type: 'sale' | 'purchase' }) {
    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)
    const contacts = useSelector((state: RootState) => state.data.contacts)
    const companies = useSelector((state: RootState) => state.data.companies)
    const projects = useSelector((state: RootState) => state.data.projects)

    useEffect(() => {
        if (!sales.didFetch && type === 'sale') {
            getInvoiceList('sale').then((res) => {
                dispatch(dataStore.setSales(res))
            })
        }
        if (!purchases.didFetch && type === 'purchase') {
            getInvoiceList('purchase').then((res) => {
                dispatch(dataStore.setPurchases(res))
            })
        }
        if (!companies.didFetch) {
            getCompanyList().then((res) => {
                dispatch(dataStore.setCompanies(res))
            })
        }
        if (!projects.didFetch) {
            getProjectList().then((res) => {
                dispatch(dataStore.setProjects(res))
            })
        }
    }, [sales.didFetch, purchases.didFetch, companies.didFetch, projects.didFetch, dispatch, type])

    const recentInvoices = useMemo(() => {
        const invoices = type === 'sale' ? sales.data : purchases.data
        return [...invoices]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 5)
    }, [type, sales.data, purchases.data])

    return (
        <Paper radius="md" withBorder style={{overflow: 'hidden'}}>
            <Stack gap={0} h={300}>
                <Group justify="space-between" align="center" p="md" h={60}>
                    <Text fw={500}>
                        Recent {type === 'sale' ? 'Sales' : 'Purchases'}
                    </Text>
                </Group>

                <Box style={{ overflowX: 'auto' }} pt={0} px='xs'>
                    <Table highlightOnHover>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>
                                    <Text size="sm" fw={600}>Date</Text>
                                </Table.Th>
                                <Table.Th>
                                    <Text size="sm" fw={600}>Number</Text>
                                </Table.Th>
                                <Table.Th>
                                    <Text size="sm" fw={600}>Contact</Text>
                                </Table.Th>
                                <Table.Th>
                                    <Text ta="right" size="sm" fw={600}>Amount</Text>
                                </Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {recentInvoices.map((invoice) => (
                                <Table.Tr
                                    key={invoice.id}
                                    onClick={() => {
                                        pushDrawer({
                                            content: <InvoiceView invoiceId={invoice.id} />,
                                            exportOverview: () => generateInvoicePDF(invoice)
                                        })
                                    }}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <Table.Td>
                                        <Text size="sm" style={{whiteSpace: 'nowrap'}}>
                                            {new Date(invoice.date).toISOString().split('T')[0]}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm" style={{whiteSpace: 'nowrap'}}>
                                            {invoice.number}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm">
                                            {contacts.data.find(c => c.id === invoice.contact_id)?.name}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td align="right" style={{whiteSpace: 'nowrap'}}>
                                        <Group gap="xs" justify="flex-end">
                                            {invoice.status === invoiceStatusTypes.refund && (
                                                <Text size="xs" c="red">Refund</Text>
                                            )}
                                            <Text size="sm">
                                                AED {numberFormatter(invoice.amount)}
                                            </Text>
                                        </Group>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                            {recentInvoices.length === 0 && (
                                <Table.Tr>
                                    <Table.Td colSpan={4} align="center">
                                        <Text size="sm" c="dimmed">No invoices found</Text>
                                    </Table.Td>
                                </Table.Tr>
                            )}
                        </Table.Tbody>
                    </Table>
                </Box>
            </Stack>
        </Paper>
    )
}