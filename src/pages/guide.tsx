import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionIcon, Alert, Box, Button, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconInfoCircle, IconMenu2, IconSearch } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import { requireAuth } from '@/lib/auth/serverSideAuth'

interface GuideSubsection {
    id: string
    title: string
    paragraphs?: string[]
    bullets?: string[]
    callout?: string
}

interface GuideSection {
    id: string
    title: string
    level: number
    subsections: GuideSubsection[]
}

interface SearchResult {
    sectionId: string
    title: string
    matchText: string
}

const sections: GuideSection[] = [
    {
        id: 'getting-started',
        title: 'Getting Started',
        level: 1,
        subsections: [
            {
                id: 'first-login',
                title: 'First Login',
                paragraphs: [
                    'A fresh installation starts with an admin account created during local setup. After signing in, the dashboard becomes the main entry point for the rest of the system.',
                    'Most configuration happens inside the app. Public branding, user management, and access control are all intended to be managed from the admin surface instead of source edits.'
                ],
                bullets: [
                    'Use the dashboard to confirm the app is connected to your database correctly.',
                    'Create additional users from Site Administration after the first admin login.',
                    'Review branding before sharing the instance with other users.'
                ]
            },
            {
                id: 'navigation-model',
                title: 'Navigation Model',
                paragraphs: [
                    'The sidebar is organized by operational domain rather than by raw database tables. Users typically move between accounting, finance, administration, HR, and operations depending on their access level.'
                ],
                bullets: [
                    'Accounting covers statements, ledgers, chart of accounts, reconciliation, and reports.',
                    'Finance covers invoices and payment workflows.',
                    'Admin covers companies and contacts.',
                    'Site Administration covers branding and user management for admins.',
                    'Operations covers projects and tanks.'
                ]
            }
        ]
    },
    {
        id: 'core-records',
        title: 'Core Records',
        level: 1,
        subsections: [
            {
                id: 'companies-and-contacts',
                title: 'Companies And Contacts',
                paragraphs: [
                    'Companies and contacts act as shared records used across invoices, payments, projects, tanks, and staff workflows. In practice, these records form the operational directory of the system.'
                ],
                bullets: [
                    'Create companies before linking operational records to them.',
                    'Use contacts for counterparties, suppliers, and customer-facing relationships.',
                    'Keep names and ownership information consistent because these values surface in multiple workflows and exports.'
                ]
            },
            {
                id: 'users-and-access',
                title: 'Users And Access',
                paragraphs: [
                    'GroupFlow supports admin users and non-admin users with section-level access settings. Admins can manage users directly from the application shell.'
                ],
                bullets: [
                    'Admins have broad access across the application.',
                    'Non-admin access is shaped by per-section permission data.',
                    'Access settings should be reviewed whenever new workflows are introduced.'
                ],
                callout: 'Permission logic is flexible but still application-defined. It is not yet a standalone policy system.'
            }
        ]
    },
    {
        id: 'financial-workflows',
        title: 'Financial Workflows',
        level: 1,
        subsections: [
            {
                id: 'invoices-and-payments',
                title: 'Invoices And Payments',
                paragraphs: [
                    'Sales and purchase invoices are tracked inside the finance area. Payments can be created independently and then assigned to invoices, which allows the system to support staged settlement workflows.'
                ],
                bullets: [
                    'Create invoices with the correct direction and counterparty context.',
                    'Record payments separately when funds are received or sent.',
                    'Use assignment and reconciliation flows to connect payments and invoice balances.'
                ]
            },
            {
                id: 'statements-ledgers-and-reporting',
                title: 'Statements, Ledgers, And Reporting',
                paragraphs: [
                    'The accounting area provides transaction views, chart-of-accounts management, reconciliation, and top-level reports such as profit and loss and balance sheet.'
                ],
                bullets: [
                    'The chart of accounts can bootstrap from the bundled defaults.',
                    'Reports depend on the consistency of the underlying ledger and invoice data.',
                    'CSV and PDF exports are available in several accounting flows.'
                ],
                callout: 'Reporting is useful today, but it should still be treated as application-level reporting rather than audited financial output.'
            }
        ]
    },
    {
        id: 'operations-and-hr',
        title: 'Operations And HR',
        level: 1,
        subsections: [
            {
                id: 'projects-and-tanks',
                title: 'Projects And Tanks',
                paragraphs: [
                    'Operational records extend beyond finance. Projects and tank workflows are included so operational events can stay close to the same companies, contacts, and financial context.'
                ],
                bullets: [
                    'Projects track timing, ownership, and related operational notes.',
                    'Tank workflows support storage and movement-oriented operational records.',
                    'These modules are useful when finance and operations need to be kept in one system.'
                ]
            },
            {
                id: 'staff-and-payroll',
                title: 'Staff And Payroll',
                paragraphs: [
                    'The HR area provides staff records, payroll management, and staff-ledger views. It is intended to cover operational payroll administration rather than serve as a full HRIS platform.'
                ],
                bullets: [
                    'Create staff records before running payroll workflows.',
                    'Use staff ledgers for employee-linked accounting visibility.',
                    'Expect this area to stay deliberately narrower than dedicated HR software.'
                ]
            }
        ]
    },
    {
        id: 'branding-and-exports',
        title: 'Branding And Exports',
        level: 1,
        subsections: [
            {
                id: 'branding',
                title: 'Branding',
                paragraphs: [
                    'Branding is configurable by admin users from the Site Administration area. The application can present a custom name, description, logo, favicon, and color palette without source changes.'
                ],
                bullets: [
                    'Update branding before distributing the application to a wider team.',
                    'Branding choices affect the shell, login experience, and exported documents.',
                    'Defaults exist in code, but runtime branding is stored in the database.'
                ]
            },
            {
                id: 'exports',
                title: 'Exports',
                paragraphs: [
                    'Several modules include PDF export helpers so teams can generate portable summaries and operational documents directly from the application.'
                ],
                bullets: [
                    'Exports are useful for operational sharing and recordkeeping.',
                    'Branding flows through many exported documents.',
                    'Generated files should still be reviewed before external distribution.'
                ]
            }
        ]
    },
    {
        id: 'constraints',
        title: 'Current Constraints',
        level: 1,
        subsections: [
            {
                id: 'what-to-expect',
                title: 'What To Expect From This Public Release',
                paragraphs: [
                    'This repository is a compact public baseline, not a finished enterprise distribution. The application is usable, but several operational assumptions are intentionally still simple.'
                ],
                bullets: [
                    'Authentication support is best suited to a single app instance today.',
                    'Uploaded files are stored in PostgreSQL.',
                    'There is no built-in sample dataset.',
                    'Deployment and observability guidance are still intentionally light.',
                    'Some product areas remain narrower than dedicated specialized tools.'
                ],
                callout: 'Treat this guide as a product orientation document, not as a compliance or production hardening guide.'
            }
        ]
    }
]

function buildSearchResults(query: string): SearchResult[] {
    if (!query.trim()) return []

    const normalizedQuery = query.toLowerCase()
    const results: SearchResult[] = []

    sections.forEach((section) => {
        if (section.title.toLowerCase().includes(normalizedQuery)) {
            results.push({
                sectionId: section.id,
                title: section.title,
                matchText: section.title
            })
        }

        section.subsections.forEach((subsection) => {
            const haystacks = [
                subsection.title,
                ...(subsection.paragraphs || []),
                ...(subsection.bullets || []),
                subsection.callout || ''
            ]

            const match = haystacks.find((value) => value.toLowerCase().includes(normalizedQuery))
            if (!match) return

            results.push({
                sectionId: subsection.id,
                title: subsection.title,
                matchText: match
            })
        })
    })

    return results
}

function GuideHeader({
    isOpen,
    onToggle,
    scrollToSection
}: {
    isOpen: boolean
    onToggle: () => void
    scrollToSection: (sectionId: string) => void
}) {
    const [searchQuery, setSearchQuery] = useState('')
    const [showResults, setShowResults] = useState(false)

    const searchResults = useMemo(() => buildSearchResults(searchQuery), [searchQuery])

    return (
        <div className="flex items-center justify-between h-16 px-4 border-b bg-background">
            <Button
                onClick={onToggle}
                className="hover:bg-sidebar-accent text-sidebar-foreground"
                variant="subtle"
                leftSection={<IconMenu2 size={18} />}
            >
                <Title order={5} className="text-foreground">
                    {!isOpen ? 'Table of Contents' : ''}
                </Title>
            </Button>

            <div className="relative">
                <TextInput
                    placeholder="Search guide..."
                    value={searchQuery}
                    onChange={(event) => {
                        setSearchQuery(event.currentTarget.value)
                        setShowResults(true)
                    }}
                    leftSection={<IconSearch size={16} />}
                    radius="md"
                    w={320}
                />

                {showResults && searchResults.length > 0 && (
                    <Paper
                        className="absolute right-0 mt-1 w-full z-50 max-h-[320px] overflow-y-auto"
                        withBorder
                        shadow="md"
                    >
                        <Stack gap={0}>
                            {searchResults.map((result) => (
                                <button
                                    key={`${result.sectionId}-${result.title}`}
                                    onClick={() => {
                                        scrollToSection(result.sectionId)
                                        setShowResults(false)
                                        setSearchQuery('')
                                    }}
                                    className={cn(
                                        'w-full text-left py-2 px-3 hover:bg-muted transition-colors',
                                        'text-sm text-foreground'
                                    )}
                                >
                                    <div className="font-medium">{result.title}</div>
                                    <div className="text-xs text-muted-foreground line-clamp-2">{result.matchText}</div>
                                </button>
                            ))}
                        </Stack>
                    </Paper>
                )}
            </div>
        </div>
    )
}

function TableOfContents({
    activeSection,
    isOpen,
    onToggle,
    scrollToSection
}: {
    activeSection: string
    isOpen: boolean
    onToggle: () => void
    scrollToSection: (sectionId: string) => void
}) {
    return (
        <div
            className={cn(
                'border-r bg-background transition-all duration-200 overflow-y-auto',
                isOpen ? 'w-80' : 'w-0 border-r-0 overflow-hidden'
            )}
        >
            <div className="flex items-center justify-between h-16 px-4 border-b">
                <Title order={5}>Contents</Title>
                <ActionIcon variant="subtle" onClick={onToggle} aria-label="Close guide navigation">
                    <IconMenu2 size={18} />
                </ActionIcon>
            </div>

            <nav className="p-4 space-y-5">
                {sections.map((section) => (
                    <div key={section.id} className="space-y-2">
                        <button
                            onClick={() => scrollToSection(section.id)}
                            className={cn(
                                'w-full text-left text-sm font-semibold transition-colors',
                                activeSection === section.id ? 'text-foreground' : 'text-muted-foreground'
                            )}
                        >
                            {section.title}
                        </button>

                        <div className="space-y-1 pl-3 border-l border-border">
                            {section.subsections.map((subsection) => (
                                <button
                                    key={subsection.id}
                                    onClick={() => scrollToSection(subsection.id)}
                                    className={cn(
                                        'w-full text-left text-sm rounded-md px-2 py-1 transition-colors',
                                        activeSection === subsection.id
                                            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    {subsection.title}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </nav>
        </div>
    )
}

export default function UserGuide() {
    const defaultDesktopOpen = !useMediaQuery('(max-width: 768px)')
    const [isOpen, setIsOpen] = useState(defaultDesktopOpen)
    const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || '')
    const sectionRefs = useRef<Record<string, HTMLElement | null>>({})

    useEffect(() => {
        setIsOpen(defaultDesktopOpen)
    }, [defaultDesktopOpen])

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                const visibleEntries = entries.filter((entry) => entry.isIntersecting)
                if (visibleEntries.length === 0) return

                const mostVisible = visibleEntries.reduce((previous, current) => {
                    return current.intersectionRatio > previous.intersectionRatio ? current : previous
                })

                setActiveSection(mostVisible.target.id)
            },
            {
                threshold: [0, 0.25, 0.5, 0.75, 1],
                rootMargin: '-10% 0px -70% 0px'
            }
        )

        sections.forEach((section) => {
            const sectionEl = sectionRefs.current[section.id]
            if (sectionEl) observer.observe(sectionEl)

            section.subsections.forEach((subsection) => {
                const subsectionEl = sectionRefs.current[subsection.id]
                if (subsectionEl) observer.observe(subsectionEl)
            })
        })

        return () => observer.disconnect()
    }, [])

    const scrollToSection = (sectionId: string) => {
        const element = sectionRefs.current[sectionId]
        if (!element) return

        element.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        })
    }

    return (
        <Box className="flex h-[calc(100vh-64px)] relative bg-background">
            <TableOfContents
                activeSection={activeSection}
                isOpen={isOpen}
                onToggle={() => setIsOpen(!isOpen)}
                scrollToSection={scrollToSection}
            />

            <Box className="flex-1 flex flex-col min-w-0">
                <GuideHeader
                    isOpen={isOpen}
                    onToggle={() => setIsOpen(!isOpen)}
                    scrollToSection={scrollToSection}
                />

                <div className="flex-1 overflow-y-auto bg-muted/30">
                    <Paper maw={900} mx="auto" withBorder p="xl" px={40} radius="md" mt="xl" mb="xl">
                        <Stack gap="xl">
                            <div>
                                <Title order={2}>GroupFlow User Guide</Title>
                                <Text mt="sm" c="dimmed">
                                    This guide explains the public product surface at a high level. It is intended to help new users orient themselves after login without embedding private operating assumptions into the repository.
                                </Text>
                            </div>

                            <Alert icon={<IconInfoCircle size={16} />} title="Scope" color="blue" variant="light">
                                The guide focuses on how the product is organized and what each area is for. For local setup and contributor workflow, use the repository docs under `docs/` and the project README.
                            </Alert>

                            {sections.map((section) => (
                                <div key={section.id} className="space-y-6">
                                    <Title
                                        id={section.id}
                                        order={4}
                                        ref={(element) => {
                                            sectionRefs.current[section.id] = element
                                        }}
                                        className="pb-2 border-b border-border"
                                        pt={16}
                                    >
                                        {section.title}
                                    </Title>

                                    {section.subsections.map((subsection) => (
                                        <div key={subsection.id} className="space-y-3 pl-2">
                                            <Title
                                                id={subsection.id}
                                                order={5}
                                                ref={(element) => {
                                                    sectionRefs.current[subsection.id] = element
                                                }}
                                            >
                                                {subsection.title}
                                            </Title>

                                            <Stack gap="sm">
                                                {(subsection.paragraphs || []).map((paragraph) => (
                                                    <Text key={paragraph} size="sm">
                                                        {paragraph}
                                                    </Text>
                                                ))}

                                                {(subsection.bullets || []).length > 0 && (
                                                    <ul className="list-disc pl-5 space-y-2 text-sm">
                                                        {subsection.bullets?.map((bullet) => (
                                                            <li key={bullet}>{bullet}</li>
                                                        ))}
                                                    </ul>
                                                )}

                                                {subsection.callout && (
                                                    <Alert color="gray" variant="light">
                                                        {subsection.callout}
                                                    </Alert>
                                                )}
                                            </Stack>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </Stack>
                    </Paper>
                </div>
            </Box>
        </Box>
    )
}

export const getServerSideProps = requireAuth()
