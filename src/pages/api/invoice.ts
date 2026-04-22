import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'
import { getInvoiceStatus } from '@/lib/utils'
import { Invoice } from '@prisma/client'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            const { type, from, batchSize } = req.query

            if (!hasViewAccess(`${type}s`, undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const skip = from ? parseInt(from as string) : 0
                const take = batchSize ? parseInt(batchSize as string) : undefined

                const invoices = await prisma.invoice.findMany({
                    where: {type: type as string},
                    omit: {file: true},
                    orderBy: {id: 'asc'},
                    skip,
                    take,
                    include: {
                        payments: {
                            select: {amount: true},
                            where: {is_future: false}
                        },
                        contact: {
                            select: {name: true}
                        }
                    }
                })

                const result = invoices.map(inv => {
                    const paid = inv.payments.reduce((sum, p) => sum + p.amount, 0)
                    const { payments, contact, ...rest } = inv
                    return {
                        ...rest,
                        date: new Date(rest.date).getTime(),
                        due: new Date(rest.due).getTime(),
                        paid,
                        outstanding: rest.amount - paid,
                        contact: contact?.name ?? '',
                        status: getInvoiceStatus(rest as Invoice, inv.payments)

                    }
                })

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error fetching invoices:', error)
                return res.status(500).json({error: 'Failed to fetch invoices'})
            }
        }
        case 'POST': {

            const invoice = req.body
            if (!hasEditAccess(`${invoice.type}s`, undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id, file, has_file, ...invoiceWithoutId } = invoice

                const result = await prisma.$transaction(async (tx) => {
                    const createdInvoice = await tx.invoice.create({
                        data: {
                            ...invoiceWithoutId,
                            date: invoice.date,
                            due: invoice.due,
                            project_allocations: invoice.project_allocations || {}
                        }
                    })

                    if (invoice.is_inventory && invoice.inventory_tanks) {
                        const inventoryTanks = invoice.inventory_tanks as Record<string, number>

                        for (const [tankId, volume] of Object.entries(inventoryTanks)) {
                            const tank = await tx.tank.findUnique({
                                where: { id: tankId }
                            })

                            if (!tank) continue

                            if (invoice.type === 'purchase') {
                                await tx.inventoryTransaction.create({
                                    data: {
                                        invoice_id: createdInvoice.id,
                                        tank_id: tankId,
                                        volume: volume,
                                        cargo: tank.current_cargo || 'Unknown',
                                        cbm_mt: tank.current_cbm_mt || 0.69,
                                        unit_cost: invoice.amount / Object.values(inventoryTanks).reduce((sum: number, vol: number) => sum + vol, 0),
                                        transaction_type: invoice.type,
                                        remaining_volume: volume
                                    }
                                })

                                const newVolume = tank.current_volume + volume
                                await tx.tank.update({
                                    where: { id: tankId },
                                    data: {
                                        current_volume: newVolume,
                                        current_cargo: tank.current_cargo || invoice.item?.split(' ')[0] || 'Product',
                                        current_cbm_mt: tank.current_cbm_mt || 0.69
                                    }
                                })
                            } else if (invoice.type === 'sale') {
                                const availableInventory = await tx.inventoryTransaction.findMany({
                                    where: {
                                        tank_id: tankId,
                                        transaction_type: 'purchase',
                                        is_consumed: false,
                                        remaining_volume: { gt: 0 }
                                    },
                                    orderBy: { sequence_number: 'asc' }
                                })

                                let volumeToConsume = volume
                                const consumptionRecords = []

                                for (const purchase of availableInventory) {
                                    if (volumeToConsume <= 0) break

                                    const availableFromPurchase = purchase.remaining_volume || purchase.volume
                                    const consumedFromPurchase = Math.min(volumeToConsume, availableFromPurchase)

                                const currentConsumedBy = purchase.consumed_by || []
                                const updatedConsumedBy = [...currentConsumedBy, createdInvoice.id]

                                await tx.inventoryTransaction.update({
                                    where: { id: purchase.id },
                                    data: {
                                        remaining_volume: availableFromPurchase - consumedFromPurchase,
                                        is_consumed: availableFromPurchase - consumedFromPurchase <= 0,
                                        consumed_by: updatedConsumedBy
                                    }
                                })

                                    consumptionRecords.push({
                                        purchase_id: purchase.id,
                                        volume_consumed: consumedFromPurchase,
                                        unit_cost: purchase.unit_cost
                                    })

                                    volumeToConsume -= consumedFromPurchase
                                }

                                const weightedCost = consumptionRecords.length > 0
                                    ? consumptionRecords.reduce((sum, record) =>
                                        sum + (record.volume_consumed * record.unit_cost), 0) / volume
                                    : invoice.amount / Object.values(inventoryTanks).reduce((sum: number, vol: number) => sum + vol, 0)

                                await tx.inventoryTransaction.create({
                                    data: {
                                        invoice_id: createdInvoice.id,
                                        tank_id: tankId,
                                        volume: volume,
                                        cargo: tank.current_cargo || 'Unknown',
                                        cbm_mt: tank.current_cbm_mt || 0.69,
                                        unit_cost: weightedCost,
                                        transaction_type: invoice.type,
                                        consumed_by: [createdInvoice.id]
                                    }
                                })

                                const newVolume = tank.current_volume - volume
                                await tx.tank.update({
                                    where: { id: tankId },
                                    data: {
                                        current_volume: Math.max(0, newVolume),
                                        current_cargo: newVolume <= 0 ? null : tank.current_cargo,
                                        current_cbm_mt: newVolume <= 0 ? null : tank.current_cbm_mt
                                    }
                                })
                            }
                        }
                    }

                    return createdInvoice
                })

                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating invoice:', error)
                return res.status(500).json({error: 'Failed to create invoice'})
            }
        }
        case 'PATCH': {

            const invoice = req.body
            if (!hasEditAccess(`${invoice.type}s`, undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id, file, has_file, ...invoiceWithoutId } = invoice

                const result = await prisma.$transaction(async (tx) => {
                    const existingInvoice = await tx.invoice.findUnique({
                        where: { id: invoice.id },
                        include: { inventory_transactions: true }
                    })

                    if (!existingInvoice) {
                        throw new Error('Invoice not found')
                    }

                    if (existingInvoice.inventory_transactions.length > 0) {
                        for (const transaction of existingInvoice.inventory_transactions) {
                            const tank = await tx.tank.findUnique({
                                where: { id: transaction.tank_id }
                            })

                            if (!tank) continue

                            if (transaction.transaction_type === 'purchase') {
                                await tx.tank.update({
                                    where: { id: transaction.tank_id },
                                    data: {
                                        current_volume: Math.max(0, tank.current_volume - transaction.volume),
                                    }
                                })
                            } else if (transaction.transaction_type === 'sale') {
                                await tx.tank.update({
                                    where: { id: transaction.tank_id },
                                    data: {
                                        current_volume: tank.current_volume + transaction.volume,
                                        current_cargo: transaction.cargo,
                                        current_cbm_mt: transaction.cbm_mt
                                    }
                                })

                                const purchaseTransactions = await tx.inventoryTransaction.findMany({
                                    where: { consumed_by: { has: invoice.id } }
                                })

                                for (const purchaseTransaction of purchaseTransactions) {
                                    const updatedConsumedBy = purchaseTransaction.consumed_by.filter(id => id !== invoice.id)
                                    await tx.inventoryTransaction.update({
                                        where: { id: purchaseTransaction.id },
                                        data: {
                                            is_consumed: updatedConsumedBy.length > 0 && (purchaseTransaction.remaining_volume || 0) <= 0,
                                            consumed_by: updatedConsumedBy,
                                            remaining_volume: { increment: transaction.volume }
                                        }
                                    })
                                }
                            }
                        }

                        await tx.inventoryTransaction.deleteMany({
                            where: { invoice_id: invoice.id }
                        })
                    }

                    const updatedInvoice = await tx.invoice.update({
                        where: { id: invoice.id },
                        data: {
                            ...invoiceWithoutId,
                            date: invoice.date,
                            due: invoice.due,
                            project_allocations: invoice.project_allocations || {}
                        }
                    })

                    if (invoice.is_inventory && invoice.inventory_tanks) {
                        const inventoryTanks = invoice.inventory_tanks as Record<string, number>

                        for (const [tankId, volume] of Object.entries(inventoryTanks)) {
                            const tank = await tx.tank.findUnique({
                                where: { id: tankId }
                            })

                            if (!tank) continue

                            if (invoice.type === 'purchase') {
                                await tx.inventoryTransaction.create({
                                    data: {
                                        invoice_id: updatedInvoice.id,
                                        tank_id: tankId,
                                        volume: volume,
                                        cargo: tank.current_cargo || 'Unknown',
                                        cbm_mt: tank.current_cbm_mt || 0.69,
                                        unit_cost: invoice.amount / Object.values(inventoryTanks).reduce((sum: number, vol: number) => sum + vol, 0),
                                        transaction_type: invoice.type,
                                        remaining_volume: volume
                                    }
                                })

                                const newVolume = tank.current_volume + volume
                                await tx.tank.update({
                                    where: { id: tankId },
                                    data: {
                                        current_volume: newVolume,
                                        current_cargo: tank.current_cargo || invoice.item?.split(' ')[0] || 'Product',
                                        current_cbm_mt: tank.current_cbm_mt || 0.69
                                    }
                                })
                            } else if (invoice.type === 'sale') {
                                const availableInventory = await tx.inventoryTransaction.findMany({
                                    where: {
                                        tank_id: tankId,
                                        transaction_type: 'purchase',
                                        is_consumed: false,
                                        remaining_volume: { gt: 0 }
                                    },
                                    orderBy: { sequence_number: 'asc' }
                                })

                                let volumeToConsume = volume
                                const consumptionRecords = []

                                for (const purchase of availableInventory) {
                                    if (volumeToConsume <= 0) break

                                    const availableFromPurchase = purchase.remaining_volume || purchase.volume
                                    const consumedFromPurchase = Math.min(volumeToConsume, availableFromPurchase)

                                    const currentConsumedBy = purchase.consumed_by || []
                                    const updatedConsumedBy = [...currentConsumedBy, updatedInvoice.id]

                                    await tx.inventoryTransaction.update({
                                        where: { id: purchase.id },
                                        data: {
                                            remaining_volume: availableFromPurchase - consumedFromPurchase,
                                            is_consumed: availableFromPurchase - consumedFromPurchase <= 0,
                                            consumed_by: updatedConsumedBy
                                        }
                                    })

                                    consumptionRecords.push({
                                        purchase_id: purchase.id,
                                        volume_consumed: consumedFromPurchase,
                                        unit_cost: purchase.unit_cost
                                    })

                                    volumeToConsume -= consumedFromPurchase
                                }

                                const weightedCost = consumptionRecords.length > 0
                                    ? consumptionRecords.reduce((sum, record) =>
                                        sum + (record.volume_consumed * record.unit_cost), 0) / volume
                                    : invoice.amount / Object.values(inventoryTanks).reduce((sum: number, vol: number) => sum + vol, 0)

                                await tx.inventoryTransaction.create({
                                    data: {
                                        invoice_id: updatedInvoice.id,
                                        tank_id: tankId,
                                        volume: volume,
                                        cargo: tank.current_cargo || 'Unknown',
                                        cbm_mt: tank.current_cbm_mt || 0.69,
                                        unit_cost: weightedCost,
                                        transaction_type: invoice.type,
                                        consumed_by: [updatedInvoice.id]
                                    }
                                })

                                const newVolume = tank.current_volume - volume
                                await tx.tank.update({
                                    where: { id: tankId },
                                    data: {
                                        current_volume: Math.max(0, newVolume),
                                        current_cargo: newVolume <= 0 ? null : tank.current_cargo,
                                        current_cbm_mt: newVolume <= 0 ? null : tank.current_cbm_mt
                                    }
                                })
                            }
                        }
                    }

                    return updatedInvoice
                })

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating invoice:', error)
                return res.status(500).json({error: 'Failed to update invoice'})
            }
        }
        case 'DELETE': {

            const { type, id } = req.body
            if (!hasEditAccess(`${type}s`, undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const result = await prisma.$transaction(async (tx) => {
                    const invoice = await tx.invoice.findUnique({
                        where: { id },
                        include: { inventory_transactions: true }
                    })

                    if (!invoice) {
                        throw new Error('Invoice not found')
                    }

                    if (invoice.is_inventory && invoice.inventory_transactions.length > 0) {

                        if (invoice.type === 'purchase') {
                            for (const transaction of invoice.inventory_transactions) {
                                if (transaction.consumed_by && transaction.consumed_by.length > 0) {
                                    const tank = await tx.tank.findUnique({
                                        where: { id: transaction.tank_id },
                                        select: { number: true }
                                    })
                                    return res.status(400).json({
                                        error: `Inventory from Tank ${tank?.number} has already been sold. This would break FIFO integrity.`
                                    })
                                }
                            }

                            for (const transaction of invoice.inventory_transactions) {
                                const tank = await tx.tank.findUnique({
                                    where: { id: transaction.tank_id }
                                })

                                if (tank) {
                                    await tx.tank.update({
                                        where: { id: transaction.tank_id },
                                        data: {
                                            current_volume: Math.max(0, tank.current_volume - transaction.volume),
                                            current_cargo: tank.current_volume - transaction.volume <= 0 ? null : tank.current_cargo,
                                            current_cbm_mt: tank.current_volume - transaction.volume <= 0 ? null : tank.current_cbm_mt
                                        }
                                    })
                                }
                            }

                        } else if (invoice.type === 'sale') {
                            for (const transaction of invoice.inventory_transactions) {
                                const tank = await tx.tank.findUnique({
                                    where: { id: transaction.tank_id }
                                })

                                if (tank) {
                                    await tx.tank.update({
                                        where: { id: transaction.tank_id },
                                        data: {
                                            current_volume: tank.current_volume + transaction.volume,
                                            current_cargo: transaction.cargo,
                                            current_cbm_mt: transaction.cbm_mt
                                        }
                                    })
                                }

                                if (transaction.consumed_by && transaction.consumed_by.length > 0) {
                                    const purchaseTransactions = await tx.inventoryTransaction.findMany({
                                        where: { consumed_by: { has: invoice.id } }
                                    })

                                    for (const purchaseTransaction of purchaseTransactions) {
                                        const updatedConsumedBy = purchaseTransaction.consumed_by.filter(id => id !== invoice.id)
                                        await tx.inventoryTransaction.update({
                                            where: { id: purchaseTransaction.id },
                                            data: {
                                                is_consumed: updatedConsumedBy.length > 0 && (purchaseTransaction.remaining_volume || 0) <= 0,
                                                consumed_by: updatedConsumedBy,
                                                remaining_volume: { increment: transaction.volume }
                                            }
                                        })
                                    }
                                }
                            }
                        }

                        await tx.inventoryTransaction.deleteMany({
                            where: { invoice_id: id }
                        })
                    }

                    await tx.invoice.delete({
                        where: { id }
                    })

                    return { message: 'Invoice deleted successfully' }
                })

                return res.status(200).json(result)
            } catch (error) {
                console.error('Error deleting invoice:', error)
                if (error instanceof Error && error.message.includes('Cannot delete purchase')) {
                    return res.status(400).json({error: error.message})
                }
                return res.status(500).json({error: 'Failed to delete invoice'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)
