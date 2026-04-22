import * as React from "react"
import { cn } from "@/lib/utils"

import classes from '@/styles/table.module.css'
import {
    IconSelector, IconChevronDown, IconChevronUp, IconDots
} from '@tabler/icons-react'
import {
    Table as MantineTable, UnstyledButton, Group, Text, Center, rem
} from '@mantine/core'
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"


const Table = React.forwardRef<
    HTMLTableElement,
    React.HTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
    <div className="relative w-full overflow-auto">
        <table
            ref={ref}
            className={cn("w-full caption-bottom text-sm", className)}
            {...props}
        />
    </div>
))
Table.displayName = "Table"

const TableHeader = React.forwardRef<
    HTMLTableSectionElement,
    React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
    <thead ref={ref} className={cn("[&_tr]:border-b", className)} {...props} />
))
TableHeader.displayName = "TableHeader"

const TableBody = React.forwardRef<
    HTMLTableSectionElement,
    React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
    <tbody
        ref={ref}
        className={cn("[&_tr:last-child]:border-0", className)}
        {...props}
    />
))
TableBody.displayName = "TableBody"

const TableFooter = React.forwardRef<
    HTMLTableSectionElement,
    React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
    <tfoot
        ref={ref}
        className={cn(
            "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
            className
        )}
        {...props}
    />
))
TableFooter.displayName = "TableFooter"

const TableRow = React.forwardRef<
    HTMLTableRowElement,
    React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
    <tr
        ref={ref}
        className={cn(
            "border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted",
            className
        )}
        {...props}
    />
))
TableRow.displayName = "TableRow"

const TableHead = React.forwardRef<
    HTMLTableCellElement,
    React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
    <th
        ref={ref}
        className={cn(
            "h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0",
            className
        )}
        {...props}
    />
))
TableHead.displayName = "TableHead"

const TableCell = React.forwardRef<
    HTMLTableCellElement,
    React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
    <td
        ref={ref}
        className={cn("p-4 align-middle [&:has([role=checkbox])]:pr-0", className)}
        {...props}
    />
))
TableCell.displayName = "TableCell"

const TableCaption = React.forwardRef<
    HTMLTableCaptionElement,
    React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
    <caption
        ref={ref}
        className={cn("mt-4 text-sm text-muted-foreground", className)}
        {...props}
    />
))
TableCaption.displayName = "TableCaption"

export function Th(props: {
    children: React.ReactNode
    reversed: boolean
    sorted: boolean
    onSort(): void
}) {
    const Icon = props.sorted ? (props.reversed ? IconChevronUp : IconChevronDown) : IconSelector
    return (
        <MantineTable.Th className={classes.th}>
            <UnstyledButton onClick={props.onSort} className={classes.control}>
                <Group justify="space-between">
                    <Text fw={500} fz="sm">
                        {props.children}
                    </Text>
                    <Center className={classes.icon}>
                        <Icon style={{ width: rem(16), height: rem(16) }} stroke={1.5} />
                    </Center>
                </Group>
            </UnstyledButton>
        </MantineTable.Th>
    )
}

export function MenuComponent(props: {
    canEdit: boolean
    id: string
    onClick: (e: React.MouseEvent) => void
    edit?: (id: string) => void
    remove?: (id: string) => void
    transaction?: (id: string, type: 'payment' | 'refund') => void
    load?: (id: string) => void
    discharge?: (id: string) => void
    transfer?: (id: string) => void
    transferTransaction?: (id: string) => void
    changePassword?: (id: string) => void
    unreconcile?: (id: string) => void
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                style={{ pointerEvents: props.canEdit ? 'auto' : 'none' }}
                onClick={props.onClick}
            >
                <IconDots size='1.2rem' stroke={1.5} />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                {props.edit && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.edit!(props.id)
                        }}
                    >
                        Edit
                    </DropdownMenuItem>
                )}
                {props.transaction && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.transaction!(props.id, 'payment')
                        }}
                    >
                        Payment
                    </DropdownMenuItem>
                )}
                {props.transaction && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.transaction!(props.id, 'refund')
                        }}
                    >
                        Refund
                    </DropdownMenuItem>
                )}
                {props.load && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.load!(props.id)
                        }}
                    >
                        Load
                    </DropdownMenuItem>
                )}
                {props.discharge && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.discharge!(props.id)
                        }}
                    >
                        Discharge
                    </DropdownMenuItem>
                )}
                {props.transfer && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.transfer!(props.id)
                        }}
                    >
                        Transfer
                    </DropdownMenuItem>
                )}
                {props.transferTransaction && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.transferTransaction!(props.id)
                        }}
                    >
                        Transfer
                    </DropdownMenuItem>
                )}
                {props.changePassword && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.changePassword!(props.id)
                        }}
                    >
                        Change Password
                    </DropdownMenuItem>
                )}
                {props.unreconcile && (
                    <DropdownMenuItem
                        onClick={(e) => {
                            e.stopPropagation()
                            props.unreconcile!(props.id)
                        }}
                    >
                        Unreconcile
                    </DropdownMenuItem>
                )}
                {props.remove && (
                    <DropdownMenuItem className='text-red-500'
                        onClick={(e) => {
                            e.stopPropagation()
                            props.remove!(props.id)
                        }}
                    >
                        Delete
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

export {
    Table,
    TableHeader,
    TableBody,
    TableFooter,
    TableHead,
    TableRow,
    TableCell,
    TableCaption,
}