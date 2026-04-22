import { useForm } from "@mantine/form"
import { RootState } from "@/redux/store"
import { useSelector, useDispatch } from "react-redux"
import { dataStore } from "@/redux/dataSlice"
import { useEffect, useRef } from "react"
import { contactStruct } from "@/lib/interface"
import { getContactList, insertContact, updateContact } from "@/lib/IO"
import { Contact } from "@prisma/client"
import Loading from "@/components/ui/loading"
import {
    Box, Button, Group, Stack, TextInput, Select, Textarea, Text
} from "@mantine/core"
import {
    Building2, User2, Mail, Phone, FileText, Info, Save, Building
} from 'lucide-react'

interface Props {
    contactId?: string
    contact?: contactStruct
    close: () => void
    refresh: () => void
}

function ContactForm({ contactId, contact: initialContact, refresh, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        contacts: false,
    })

    const contacts = useSelector((state: RootState) => state.data.contacts)
    const contact = contacts.data.find(c => c.id === contactId) || initialContact

    useEffect(() => {
        if (!contacts.didFetch && !fetchingRef.current.contacts) {
            fetchingRef.current.contacts = true
            getContactList().then((data) => {
                dispatch(dataStore.setContacts(data))
                fetchingRef.current.contacts = false
            })
        }
    }, [contacts.didFetch, dispatch])

    const form = useForm<Contact>({
        initialValues: {
            name: contact?.name || "",
            type: contact?.type || "customer",
            id: contact?.id || "",
            contact_name: contact?.contact_name || "",
            contact_email: contact?.contact_email || "",
            contact_number: contact?.contact_number || "",
            notes: contact?.notes || "",
            created_at: contact?.created_at || new Date()
        },
        validate: {
            name: (value) => (value ? null : "Company name is required"),
            type: (value) => (value ? null : "Contact type is required"),
        },
    })

    const handleSubmit = (values: Contact) => {
        const finalize = () => {
            refresh()
            close()
            form.reset()
            dispatch(dataStore.contactsLoaded())
        }

        dispatch(dataStore.contactsLoading())

        if (contact?.id) {
            updateContact(values).then(() => finalize())
        } else {
            insertContact(values).then(() => finalize())
        }
    }

    if (!contacts.didFetch || fetchingRef.current.contacts) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Building2 size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {contact ? "Edit Contact" : "New Contact"}
                    </Text>
                </Group>
            </Box>

            <form id="contact-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Building size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Company Details</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Company Name"
                                placeholder="Enter company name"
                                {...form.getInputProps("name")}
                                radius="md"
                            />
                            <Select
                                label="Contact Type"
                                placeholder="Select contact type"
                                data={[
                                    { value: "supplier", label: "Supplier" },
                                    { value: "customer", label: "Customer" },
                                    { value: "both", label: "Both" },
                                ]}
                                {...form.getInputProps("type")}
                                radius="md"
                                clearable={false}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Info size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Contact Information</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Contact Person"
                                placeholder="Enter contact person's name"
                                {...form.getInputProps("contact_name")}
                                radius="md"
                                leftSection={<User2 size={16} className="text-muted-foreground" />}
                            />
                            <TextInput
                                label="Contact Email"
                                placeholder="Enter contact email"
                                {...form.getInputProps("contact_email")}
                                radius="md"
                                leftSection={<Mail size={16} className="text-muted-foreground" />}
                            />
                            <TextInput
                                label="Contact Number"
                                placeholder="Enter contact number"
                                {...form.getInputProps("contact_number")}
                                radius="md"
                                leftSection={<Phone size={16} className="text-muted-foreground" />}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Additional Notes</Text>
                        </Group>

                        <Textarea
                            placeholder="Enter any additional notes"
                            {...form.getInputProps("notes")}
                            radius="md"
                            minRows={3}
                        />
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}

function SubmitButton({ contactId }: any) {

    const loading = useSelector((state: RootState) => state.data.contacts.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="contact-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {contactId ? "Update Contact" : "Create Contact"}
            </Button>
        </Group>
    )
}

export default function ContactFormWithFooter({ contactId, contact, refresh, close }: Props) {

    return {
        content: <ContactForm
            contactId={contactId}
            contact={contact}
            refresh={refresh}
            close={close}
        />,
        footer: <SubmitButton contactId={contactId} />
    }
}