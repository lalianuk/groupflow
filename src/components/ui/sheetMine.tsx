"use client"

import { ReactNode, useRef, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, FileDown } from "lucide-react"
import { Button } from "./button"
import { useMediaQuery } from '@mantine/hooks'
import { Group } from '@mantine/core'

interface CustomSheetProps {
    children: ReactNode
    isOpen: boolean
    onClose: () => void
    position: number
    totalDrawers: number
    isTopMost: boolean
    isClosing?: boolean
    footer?: ReactNode
    exportOverview?: () => void
    exportSOA?: () => void
}

export function CustomSheet({
    children,
    isOpen,
    onClose,
    position,
    totalDrawers,
    isTopMost,
    isClosing = false,
    footer,
    exportOverview,
    exportSOA
}: CustomSheetProps) {
    const DRAWER_WIDTH = 700
    const SCREEN_PERCENT_LIMIT = 0.8
    const sheetRef = useRef<HTMLDivElement>(null)

    const [windowWidth, setWindowWidth] = useState(window.innerWidth)
    const isMobile = useMediaQuery('(max-width: 700px)')
    const currentWidth = useMediaQuery(`(max-width: ${DRAWER_WIDTH}px)`)

    const effectiveDrawerWidth = currentWidth ? window.innerWidth - 32 : DRAWER_WIDTH

    useEffect(() => {
        const handleResize = () => {
            setWindowWidth(window.innerWidth)
        }

        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!isTopMost || !sheetRef.current) return

            const drawerRect = sheetRef.current.getBoundingClientRect()
            const clickX = event.clientX
            const clickY = event.clientY

            const isClickInsideDrawer = (
                clickX >= drawerRect.left &&
                clickX <= drawerRect.right &&
                clickY >= drawerRect.top &&
                clickY <= drawerRect.bottom
            )

            if (!isClickInsideDrawer) {
                onClose()
            }
        }

        if (isOpen) {
            const timeoutId = setTimeout(() => {
                document.addEventListener('mousedown', handleClickOutside)
            }, 300)

            return () => {
                clearTimeout(timeoutId)
                document.removeEventListener('mousedown', handleClickOutside)
            }
        }
    }, [isOpen, onClose, isTopMost])

    useEffect(() => {
        if (isOpen && isTopMost) {
            document.body.style.overflow = 'hidden'
        }

        return () => {
            if (isTopMost) {
                document.body.style.overflow = 'auto'
            }
        }
    }, [isOpen, isTopMost])

    useEffect(() => {
        const handleEscKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isOpen && isTopMost) {
                onClose()
            }
        }

        document.addEventListener('keydown', handleEscKey)
        return () => document.removeEventListener('keydown', handleEscKey)
    }, [isOpen, onClose, isTopMost])

    const calculatePosition = () => {
        const screenWidth = windowWidth - 16
        const pinnedPosition = screenWidth * SCREEN_PERCENT_LIMIT - effectiveDrawerWidth

        if (isMobile) {
            return screenWidth - effectiveDrawerWidth
        }

        if (isClosing) {
            if (position === totalDrawers - 2) {
                return screenWidth - effectiveDrawerWidth
            }
            if (position === 0) {
                return Math.max(pinnedPosition, 0)
            }
            const availableSpace = screenWidth - effectiveDrawerWidth - pinnedPosition
            const stepSize = availableSpace / (totalDrawers - 2)
            const offset = position * stepSize
            return pinnedPosition + offset
        }

        if (totalDrawers === 1) {
            return screenWidth - effectiveDrawerWidth
        }

        if (position === totalDrawers - 1) {
            return screenWidth - effectiveDrawerWidth
        }

        if (position === 0) {
            return Math.max(pinnedPosition, 0)
        }

        const availableSpace = screenWidth - effectiveDrawerWidth - pinnedPosition
        const stepSize = availableSpace / (totalDrawers - 1)
        const offset = (position) * stepSize

        return pinnedPosition + offset
    }

    const calculateZIndex = () => {
        return position + 10
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {isTopMost && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            style={{
                                position: 'fixed',
                                top: 16,
                                left: 16,
                                right: 16,
                                bottom: 16,
                                background: 'rgba(0, 0, 0, 0)',
                                zIndex: calculateZIndex()
                            }}
                        />
                    )}
                    <motion.div
                        ref={sheetRef}
                        initial={{ x: windowWidth }}
                        animate={{
                            x: calculatePosition(),
                            zIndex: calculateZIndex()
                        }}
                        exit={{ x: windowWidth }}
                        transition={{
                            type: "tween",
                            duration: 0.2,
                            delay: isClosing ? 0 : 0
                        }}
                        style={{
                            position: 'fixed',
                            top: 16,
                            bottom: 16,
                            width: effectiveDrawerWidth,
                            background: 'hsl(var(--sidebar-background))',
                            boxShadow: '0 0 10px rgba(0, 0, 0, 0.05)',
                            borderRadius: 'calc(var(--radius) * 1.7)',
                            border: '1px solid hsl(var(--sidebar-border))',
                            display: 'flex',
                            flexDirection: 'column',
                            paddingBottom: '16px'
                        }}
                    >
                        <div style={{
                            padding: '8px',
                            borderBottom: '1px solid hsl(var(--sidebar-border))',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            backgroundColor: 'white',
                            borderTopLeftRadius: 'calc(var(--radius) * 1.7)',
                            borderTopRightRadius: 'calc(var(--radius) * 1.7)'
                        }}>
                            <Button
                                variant="ghost"
                                onClick={onClose}
                                className="gap-2"
                            >
                                <ArrowLeft size={16} />
                                Back
                            </Button>
                            <Group gap={0}>
                                <>
                                    {exportSOA && (
                                        <Button
                                            variant="ghost"
                                            onClick={exportSOA}
                                        >
                                            <FileDown size={16} />
                                            Export SOA
                                        </Button>
                                    )}
                                    {exportOverview && (
                                        <Button
                                            variant="ghost"
                                            onClick={exportOverview}
                                        >
                                            <FileDown size={16} />
                                            Export Summary
                                        </Button>
                                    )}
                                </>
                            </Group>
                        </div>
                        <div style={{
                            flex: 1,
                            overflow: 'auto',
                            padding: '8px',
                            borderRadius: 'inherit',
                        }}>
                            {children}
                        </div>
                        {footer && (
                            <div style={{
                                borderTop: '1px solid hsl(var(--sidebar-border))',
                                backgroundColor: 'white',
                                borderBottomLeftRadius: 'calc(var(--radius) * 1.7)',
                                borderBottomRightRadius: 'calc(var(--radius) * 1.7)',
                                padding: '16px'
                            }}>
                                {footer}
                            </div>
                        )}
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    )
}