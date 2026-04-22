import { useForm } from "@mantine/form"
import { RootState } from "@/redux/store"
import { DateInput } from "@mantine/dates"
import { useEffect, useMemo, useRef } from "react"
import { dataStore } from "@/redux/dataSlice"
import { projectStruct } from "@/lib/interface"
import { useDispatch, useSelector } from "react-redux"
import { createSelector } from "@reduxjs/toolkit"
import Loading from "@/components/ui/loading"
import { Project } from "@prisma/client"
import {
    Box, Button, Group, Stack, TextInput, MultiSelect, Select, Text, Textarea
} from "@mantine/core"
import {
    getCompanyList, getProjectList, getTankList, insertProject, updateProject
} from "@/lib/IO"
import {
    Save, Folder, FileText, Calendar, Activity, Building2,
    Link, Package, Database, FileDigit, DollarSign
} from "lucide-react"

interface Props {
    projectId?: string
    project?: projectStruct
    close: () => void
}

const selectProjects = (state: RootState) => state.data.projects.data
const selectCompanies = (state: RootState) => state.data.companies.data

const makeSelectLinkedProjects = (type: string, projectId?: string) =>
    createSelector(
        [selectProjects],
        (projects) => projects.filter((p: projectStruct) => p.id !== projectId
    )
)

function ProjectForm({ projectId, project: initialProject, close }: Props) {

    const dispatch = useDispatch()

    const fetchingRef = useRef({
        companies: false,
        projects: false,
        sales: false,
        purchases: false,
        tanks: false,
    })

    const companies = useSelector(selectCompanies)
    const projects = useSelector(selectProjects)
    const companiesDidFetch = useSelector((state: RootState) => state.data.companies.didFetch)
    const projectsDidFetch = useSelector((state: RootState) => state.data.projects.didFetch)
    const tanks = useSelector((state: RootState) => state.data.tanks)

    const project = useMemo(() =>
        projects.find(p => p.id === projectId) || initialProject,
        [projectId, initialProject, projects]
    )

    const form = useForm<projectStruct>({
        initialValues: {
            id: project?.id || '',
            number: project?.number || '',
            name: project?.name || '',
            start: project?.start || Date.now(),
            end: project?.end || Date.now(),
            cargo: project?.cargo || '',
            status: project?.status || 'Pending',
            notes: project?.notes || '',
            tanks: project?.tanks || [],
            vessels: project?.vessels || [],
            company: project?.company || '',
            type: project?.type || 'Sale & Purchase',
            linked_projects: project?.linked_projects || [],
            company_name: project?.company_name || ''
        },
        validate: {
            number: (value) => (value ? null : 'Project number is required'),
            name: (value) => (value ? null : 'Project name is required'),
            start: (value) => (value ? null : 'Start date is required'),
            end: (value) => (value ? null : 'End date is required'),
            cargo: (value) => (value ? null : 'Cargo description is required'),
            status: (value) => (value ? null : 'Status is required'),
            company: (value) => (value ? null : 'Company is required'),
            type: (value) => (value ? null : 'Project type is required')
        }
    })

    const availableProjects = useSelector(useMemo(
        () => makeSelectLinkedProjects(form.values.type, project?.id),
        [form.values.type, project?.id]
    ))

    const availableCompanies = useMemo(() =>
        companies.map(company => ({
            value: company.id!,
            label: company.name
        })),
        [companies]
    )

    useEffect(() => {
        if (!companiesDidFetch && !fetchingRef.current.companies) {
            fetchingRef.current.companies = true
            getCompanyList().then(data => {
                dispatch(dataStore.setCompanies(data))
                fetchingRef.current.companies = false
            })
        }
        if (!projectsDidFetch && !fetchingRef.current.projects) {
            fetchingRef.current.projects = true
            getProjectList().then(data => {
                dispatch(dataStore.setProjects(data))
                fetchingRef.current.projects = false
            })
        }
        if (!tanks.didFetch && !fetchingRef.current.tanks) {
            fetchingRef.current.tanks = true
            getTankList().then(data => {
                dispatch(dataStore.setTanks(data))
                fetchingRef.current.tanks = false
            })
        }
    }, [companiesDidFetch, projectsDidFetch, tanks , fetchingRef, dispatch])

    const handleSubmit = async (values: projectStruct) => {
        dispatch(dataStore.projectsLoading())

        const { start, end, company, company_name, ...rest } = values
        const project: Project = {
            ...rest,
            start: new Date(start),
            end: new Date(end),
            company_id: values.company
        }

        try {
            if (projectId) {
                await updateProject(project)
            } else {
                await insertProject(project)
            }
            dispatch(dataStore.projectsLoaded())
            dispatch(dataStore.refreshData())
            close()
            form.reset()
        } catch (error) {
            console.error('Error saving project:', error)
        } finally {
            dispatch(dataStore.projectsLoaded())
            dispatch(dataStore.refreshData())
        }
    }

    if (
        !companiesDidFetch || !projectsDidFetch || !tanks.didFetch ||
        Object.values(fetchingRef.current).some(value => value)
    ) {
        return <Loading />
    }

    return (
        <Stack gap="lg" px="md">
            <Box py="md">
                <Group gap="xs">
                    <Folder size={24} className="text-muted-foreground" />
                    <Text size="xl" fw={700}>
                        {project ? 'Edit Project' : 'New Project'}
                    </Text>
                </Group>
            </Box>

            <form id="project-form" onSubmit={form.onSubmit(handleSubmit)}>
                <Stack gap="lg">
                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Text size="lg" fw={600}>Project Details</Text>
                        </Group>

                        <Stack gap="md">
                            <Select
                                label="Company"
                                placeholder="Select company"
                                leftSection={<Building2 size={16} className="text-muted-foreground" />}
                                data={availableCompanies}
                                radius="md"
                                searchable
                                disabled={!companiesDidFetch}
                                allowDeselect={false}
                                {...form.getInputProps('company')}
                            />

                            <TextInput
                                label="Project Number"
                                placeholder="Project Code"
                                leftSection={<FileDigit size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('number')}
                            />

                            <TextInput
                                label="Project Name"
                                placeholder="Project Name"
                                leftSection={<FileText size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('name')}
                            />

                            <Select
                                label="Project Type"
                                placeholder="Select project type"
                                leftSection={<DollarSign size={16} className="text-muted-foreground" />}
                                data={['Purchase','Sale','Sale & Purchase']}
                                radius="md"
                                allowDeselect={false}
                                {...form.getInputProps('type')}
                            />

                            <DateInput
                                label="Start Date"
                                placeholder="Select start date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                onChange={(date) => form.setFieldValue('start', date?.getTime() || 0)}
                                value={new Date(form.values.start)}
                            />

                            <DateInput
                                label="End Date"
                                placeholder="Expected end date"
                                leftSection={<Calendar size={16} className="text-muted-foreground" />}
                                radius="md"
                                onChange={(date) => form.setFieldValue('end', date?.getTime() || 0)}
                                value={new Date(form.values.end)}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Text size="lg" fw={600}>Operations</Text>
                        </Group>

                        <Stack gap="md">
                            <TextInput
                                label="Cargo"
                                placeholder="Cargo description"
                                leftSection={<Package size={16} className="text-muted-foreground" />}
                                radius="md"
                                {...form.getInputProps('cargo')}
                            />

                            <Select
                                label="Status"
                                placeholder="Select status"
                                leftSection={<Activity size={16} className="text-muted-foreground" />}
                                radius="md"
                                data={['Pending', 'Active', 'Completed', 'Cancelled']}
                                allowDeselect={false}
                                {...form.getInputProps('status')}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <Link size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Links</Text>
                        </Group>

                        <Stack gap="md">
                            <MultiSelect
                                label="Linked Projects"
                                placeholder="Select linked projects"
                                leftSection={<Folder size={16} className="text-muted-foreground" />}
                                data={availableProjects.map(p => ({
                                    value: p.id!,
                                    label: `${p.number} - ${p.name}`
                                }))}
                                radius="md"
                                searchable
                                disabled={!projectsDidFetch}
                                {...form.getInputProps('linked_projects')}
                            />

                            <MultiSelect
                                label="Linked Tanks"
                                placeholder="Select tanks"
                                leftSection={<Database size={16} className="text-muted-foreground" />}
                                data={tanks.data.map(tank => ({
                                    value: tank.id!,
                                    label: `${tank.number} - ${tank.location}`
                                }))}
                                radius="md"
                                searchable
                                {...form.getInputProps('tanks')}
                            />
                        </Stack>
                    </Box>

                    <Box
                        className="bg-white rounded-lg p-4"
                        style={{ border: '1px solid var(--mantine-color-gray-2)' }}
                    >
                        <Group gap="xs" mb="md">
                            <FileText size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Notes</Text>
                        </Group>

                        <Textarea
                            label="Notes"
                            placeholder="Project notes"
                            radius="md"
                            {...form.getInputProps('notes')}
                        />
                    </Box>
                </Stack>
            </form>
        </Stack>
    )
}


function SubmitButton({ project, projectId }: any) {

    const loading = useSelector((state: RootState) => state.data.projects.loading)

    return (
        <Group justify="flex-end">
            <Button
                type="submit"
                form="project-form"
                radius="md"
                leftSection={<Save size={16} />}
                variant="outline"
                color="indigo"
                loading={loading}
                disabled={loading}
            >
                {project || projectId ? 'Update Project' : 'Create Project'}
            </Button>
        </Group>
    )
}

export default function ProjectFormWithFooter({ projectId, project, close }: Props) {
    return {
        content: <ProjectForm
            projectId={projectId}
            project={project}
            close={close}
        />,
        footer: <SubmitButton project={project} projectId={projectId} />
    }
}