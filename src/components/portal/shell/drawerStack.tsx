import { createContext, useContext, useState, ReactNode, useRef } from 'react'
import { useRouter } from 'next/router'
import { v4 as uuidv4 } from 'uuid'
import { CustomSheet } from '@/components/ui/sheetMine'
import { useEffect } from 'react'

type DrawerItem = {
    id: string
    content: ReactNode
    footer?: ReactNode
    exportOverview?: () => void
    exportSOA?: () => void
}

type DrawerContextType = {
    pushDrawer: ({
        content, footer, exportOverview, exportSOA
    }: {
        content: ReactNode,
        footer?: ReactNode,
        exportOverview?: () => void,
        exportSOA?: () => void
        }
    ) => void
    removeDrawer: (index: number) => void
    setDrawers: (drawers: DrawerItem[]) => void
    closeDrawer: (index: number) => void
    stack: DrawerItem[]
}

const DrawerContext = createContext<DrawerContextType | null>(null)

export function DrawerProvider({ children }: { children: ReactNode }) {
    const [stack, setStack] = useState<DrawerItem[]>([])
    const [closingIndex, setClosingIndex] = useState<number | null>(null)
    const isOpeningRef = useRef(false)
    const MAX_DRAWERS = 10

    const pushDrawer = ({
        content, footer, exportOverview, exportSOA
    }: {
        content: ReactNode,
        footer?: ReactNode,
        exportOverview?: () => void,
        exportSOA?: () => void
    }) => {
        if (isOpeningRef.current) return
        isOpeningRef.current = true

        const id = uuidv4()
        setStack(prev => {
            if (prev.length >= MAX_DRAWERS) {
                return [...prev.slice(prev.length - MAX_DRAWERS + 1), { id, content, footer, exportOverview, exportSOA }]
            }
            return [...prev, { id, content, footer, exportOverview, exportSOA }]
        })

        setTimeout(() => {
            isOpeningRef.current = false
        }, 250)
    }

    const removeDrawer = (index: number) => {
        setStack(prev => {
            const newStack = [...prev]
            newStack.splice(index, 1)
            return newStack
        })
    }

    const setDrawers = (drawers: DrawerItem[]) => {
        setStack(drawers)
    }

    const closeDrawer = (index: number) => {
        setClosingIndex(index)

        if (index < stack.length - 1) {
            setTimeout(() => {
                const newStack = stack.slice(0, index)
                setDrawers(newStack)
                setClosingIndex(null)
            }, 200)
        } else {
            setTimeout(() => {
                removeDrawer(index)
                setClosingIndex(null)
            }, 200)
        }
    }

    return (
        <DrawerContext.Provider value={{ pushDrawer, removeDrawer, setDrawers, closeDrawer, stack }}>
            {children}
            <DrawerStack closingIndex={closingIndex} />
        </DrawerContext.Provider>
    )
}

export const useDrawer = () => {
    const context = useContext(DrawerContext)
    if (!context) throw new Error('useDrawer must be used within DrawerProvider')
    return context
}

function DrawerStack({ closingIndex }: { closingIndex: number | null }) {
    const { stack, closeDrawer, setDrawers } = useDrawer()
    const router = useRouter()

    useEffect(() => {
        const handleRouteChange = () => {
            setDrawers([])
        }

        window.addEventListener('popstate', handleRouteChange)
        router.events.on('routeChangeStart', handleRouteChange)

        return () => {
            window.removeEventListener('popstate', handleRouteChange)
            router.events.off('routeChangeStart', handleRouteChange)
        }
    }, [router, setDrawers])

    return (
        <>
            {stack.map((drawer, index) => (
                <CustomSheet
                    key={drawer.id}
                    isOpen={closingIndex !== index}
                    onClose={() => closeDrawer(index)}
                    position={index}
                    totalDrawers={stack.length}
                    isTopMost={index === stack.length - 1}
                    footer={drawer.footer}
                    exportOverview={drawer.exportOverview}
                    exportSOA={drawer.exportSOA}
                >
                    {drawer.content}
                </CustomSheet>
            ))}
        </>
    )
}