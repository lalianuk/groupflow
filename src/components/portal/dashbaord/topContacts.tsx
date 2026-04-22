import { useState, useMemo, useEffect, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { Paper, Stack, Group, Text, Box, Table, Select } from '@mantine/core'
import { contactStruct, invoiceStatusTypes } from '@/lib/interface'
import { useDrawer } from '@/components/portal/shell/drawerStack'
import ContactView from '@/components/portal/contact/contactView'
import { numberFormatter } from '@/lib/utils'
import { getContactList, getInvoiceList } from '@/lib/IO'
import { dataStore } from '@/redux/dataSlice'
import { generateContactPDF } from '@/lib/pdfExport/contactPDF'
import { generateContactSOA } from '@/lib/pdfExport/contactSOA'

interface TopContactsCardProps {
    type: 'customer' | 'supplier'
}

export default function TopContactsCard({ type }: TopContactsCardProps) {

    const dispatch = useDispatch()
    const { pushDrawer } = useDrawer()

    const [sortBy, setSortBy] = useState<'recent' | 'outstanding' | 'active'>('outstanding')

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const sales = useSelector((state: RootState) => state.data.sales)
    const purchases = useSelector((state: RootState) => state.data.purchases)

    useEffect(() => {
        if (!contacts.didFetch) {
            getContactList().then((res) => {
                dispatch(dataStore.setContacts(res))
            })
        }
        if (!sales.didFetch) {
            getInvoiceList('sale').then((res) => {
                dispatch(dataStore.setSales(res))
            })
        }
        if (!purchases.didFetch) {
            getInvoiceList('purchase').then((res) => {
                dispatch(dataStore.setPurchases(res))
            })
        }
    }, [contacts.didFetch, sales.didFetch, purchases.didFetch, dispatch])

    const filteredContacts = useMemo(() => {
        if (!contacts.didFetch) return []
        return contacts.data.filter(contact => {
            if (type === 'customer') {
                return contact.type === 'customer' || contact.type === 'both'
            } else {
                return contact.type === 'supplier' || contact.type === 'both'
            }
        })
    }, [contacts, type])


    const getNetOutstanding = useCallback((contact: contactStruct) => {
        const invoices = [...sales.data, ...purchases.data]
            .filter(inv => inv.contact_id === contact.id)
        return invoices.reduce((sum, inv) => {
            if (inv.status === invoiceStatusTypes.refund) return sum
            return sum + inv.outstanding
        }, 0)
    }, [sales.data, purchases.data])

    const getInvoiceCount = useCallback((contact: contactStruct) => {
        const invoices = [...sales.data, ...purchases.data]
            .filter(inv => inv.contact_id === contact.id)
        return invoices.length
    }, [sales.data, purchases.data])

    const getLatestInvoiceDate = useCallback((contact: contactStruct) => {
        const invoices = [...sales.data, ...purchases.data]
            .filter(inv => inv.contact_id === contact.id)
        if (invoices.length === 0) return '-'
        const latest = invoices.reduce((latest, inv) => {
            return latest > new Date(inv.date) ? latest : new Date(inv.date)
        }, new Date(0))
        return latest.toISOString().split('T')[0]
    }, [sales.data, purchases.data])

    const sortedContacts = useMemo(() => {
        const contactsToSort = [...filteredContacts]

        if (sortBy === 'outstanding') {
            return contactsToSort
                .sort((a, b) => getNetOutstanding(b) - getNetOutstanding(a))
                .slice(0, 5)
        } else if (sortBy === 'active') {
            return contactsToSort
                .sort((a, b) => getInvoiceCount(b) - getInvoiceCount(a))
                .slice(0, 5)
        } else {
            return contactsToSort
                .sort((a, b) => (
                    new Date(getLatestInvoiceDate(b)).getTime() - new Date(getLatestInvoiceDate(a)).getTime())
                )
                .slice(0, 5)
        }
    }, [filteredContacts, sortBy, getInvoiceCount, getNetOutstanding, getLatestInvoiceDate])

    return (
        <Paper radius="md" withBorder style={{overflow: 'hidden'}}>
            <Stack gap={0} h={300}>
                <Group justify="space-between" align="center" p="md" h={60}>
                    <Text fw={500}>
                        {type === 'customer' ? 'Top Customers' : 'Top Suppliers'}
                        </Text>
                    <Select
                        size="xs"
                        radius="md"
                        data={[
                            { value: 'outstanding', label: 'Outstanding' },
                            { value: 'recent', label: 'Recent' },
                            { value: 'active', label: 'Most Active' }
                        ]}
                        value={sortBy}
                        onChange={(value) => setSortBy(value as 'recent' | 'outstanding' | 'active')}
                        allowDeselect={false}
                    />
                </Group>

                <Box style={{ overflowX: 'auto' }} pt={0} px='xs'>
                    <Table highlightOnHover>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>
                                    <Text size="sm" fw={600}>
                                        Name
                                    </Text>
                                </Table.Th>
                                <Table.Th>
                                    <Text ta="right" size="sm" fw={600}>
                                        {sortBy === 'recent' && 'Latest Invoice'}
                                        {sortBy === 'outstanding' && 'Total Invoiced'}
                                        {sortBy === 'active' && 'Total Invoices'}
                                    </Text>
                                </Table.Th>
                                <Table.Th>
                                    <Text ta="right" size="sm" fw={600}>
                                        {sortBy === 'recent' && 'Invoice Value'}
                                        {sortBy === 'outstanding' && 'Outstanding'}
                                        {sortBy === 'active' && 'Outstanding'}
                                    </Text>
                                </Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {sortedContacts.map((contact) => (
                                <Table.Tr
                                    key={contact.id}
                                    onClick={() => {
                                        pushDrawer({
                                            content: <ContactView contactId={contact.id} />,
                                            exportOverview: () => generateContactPDF(contact),
                                            exportSOA: () => generateContactSOA(contact)
                                        })
                                    }}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <Table.Td>
                                        <Group gap="xs">
                                            <Text size="sm">{contact.name}</Text>
                                            {contact.type === 'both' && (
                                                <Text size="xs" c="dimmed">
                                                    ({type === 'customer' ? 'Also Supplier' : 'Also Customer'})
                                                </Text>
                                            )}
                                        </Group>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text size="sm" ta="right" style={{whiteSpace: 'nowrap'}}>
                                            {sortBy === 'recent' && getLatestInvoiceDate(contact)}
                                            {sortBy === 'outstanding' && `AED ${numberFormatter(contact.invoiced)}`}
                                            {sortBy === 'active' && getInvoiceCount(contact)}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td align="right">
                                        <Text size="sm" style={{whiteSpace: 'nowrap'}}>
                                            {sortBy === 'recent' && `AED ${numberFormatter(contact.invoiced)}`}
                                            {(sortBy === 'outstanding' || sortBy === 'active') &&
                                                `AED ${numberFormatter(getNetOutstanding(contact))}`}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                            {sortedContacts.length === 0 && (
                                <Table.Tr>
                                    <Table.Td colSpan={3} align="center">
                                        <Text size="sm" c="dimmed">No contacts found</Text>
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