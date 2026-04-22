import { prisma } from '@/lib/prisma'
import { withAuthentication } from '@/lib/auth/authentication'
import { NextApiRequest, NextApiResponse } from 'next'
import { hasEditAccess, hasViewAccess } from '@/lib/auth/authorization'

async function handler(req: NextApiRequest, res: NextApiResponse) {

    switch (req.method) {
        case 'GET': {
            if (!hasViewAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const tanks = await prisma.tank.findMany({
                    orderBy: {id: 'asc'}
                })
                return res.status(200).json(tanks)
            } catch (error) {
                console.error('Error fetching tanks:', error)
                return res.status(500).json({error: 'Failed to fetch tanks'})
            }
        }
        case 'POST': {
            if (!hasEditAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            const { transfer, ...tankData } = req.body

            if (transfer) {
                try {
                    const { sourceTankId, destinationTankId, volume } = transfer

                    await prisma.$transaction(async (tx) => {
                        const sourceTank = await tx.tank.findUnique({ where: { id: sourceTankId } })
                        const destinationTank = await tx.tank.findUnique({ where: { id: destinationTankId } })

                        if (!sourceTank || !destinationTank) {
                            throw new Error('Tank not found')
                        }

                        if (sourceTank.current_volume < volume) {
                            throw new Error('Insufficient volume in source tank')
                        }

                        const availableInventory = await tx.inventoryTransaction.findMany({
                            where: {
                                tank_id: sourceTankId,
                                transaction_type: 'purchase',
                                remaining_volume: { gt: 0 }
                            },
                            orderBy: { sequence_number: 'asc' }
                        })

                        let volumeToTransfer = volume
                        const transferredBatches = []

                        for (const batch of availableInventory) {
                            if (volumeToTransfer <= 0) break

                            const availableFromBatch = batch.remaining_volume || batch.volume
                            const volumeFromThisBatch = Math.min(volumeToTransfer, availableFromBatch)

                            transferredBatches.push({
                                originalBatchId: batch.id,
                                volume: volumeFromThisBatch,
                                cargo: batch.cargo,
                                cbm_mt: batch.cbm_mt,
                                unit_cost: batch.unit_cost,
                                invoice_id: batch.invoice_id,
                                consumed_by: batch.consumed_by
                            })

                            await tx.inventoryTransaction.update({
                                where: { id: batch.id },
                                data: {
                                    remaining_volume: availableFromBatch - volumeFromThisBatch
                                }
                            })

                            volumeToTransfer -= volumeFromThisBatch
                        }

                        if (volumeToTransfer > 0) {
                            throw new Error('Insufficient inventory in source tank')
                        }

                        for (const batch of transferredBatches) {
                            await tx.inventoryTransaction.create({
                                data: {
                                    invoice_id: batch.invoice_id,
                                    tank_id: destinationTankId,
                                    volume: batch.volume,
                                    cargo: batch.cargo,
                                    cbm_mt: batch.cbm_mt,
                                    unit_cost: batch.unit_cost,
                                    transaction_type: 'purchase',
                                    remaining_volume: batch.volume,
                                    consumed_by: batch.consumed_by
                                }
                            })
                        }

                        await tx.tank.update({
                            where: { id: sourceTankId },
                            data: {
                                current_volume: Math.max(0, sourceTank.current_volume - volume),
                                current_cargo: sourceTank.current_volume - volume <= 0 ? null : sourceTank.current_cargo,
                                current_cbm_mt: sourceTank.current_volume - volume <= 0 ? null : sourceTank.current_cbm_mt
                            }
                        })

                        await tx.tank.update({
                            where: { id: destinationTankId },
                            data: {
                                current_volume: destinationTank.current_volume + volume,
                                current_cargo: destinationTank.current_cargo || sourceTank.current_cargo,
                                current_cbm_mt: destinationTank.current_cbm_mt || sourceTank.current_cbm_mt
                            }
                        })
                    })

                    return res.status(200).json({ message: 'Transfer completed successfully' })
                } catch (error) {
                    console.error('Error processing tank transfer:', error)
                    return res.status(500).json({
                        error: error instanceof Error ? error.message : 'Failed to process transfer'
                    })
                }
            }

            try {
                const result = await prisma.tank.create({
                    data: tankData
                })
                return res.status(201).json(result)
            } catch (error) {
                console.error('Error creating tank:', error)
                return res.status(500).json({error: 'Failed to create tank'})
            }
        }
        case 'PATCH': {
            if (!hasEditAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const tank = req.body
                const result = await prisma.tank.update({
                    where: { id: tank.id },
                    data: tank
                })
                return res.status(200).json(result)
            } catch (error) {
                console.error('Error updating tank:', error)
                return res.status(500).json({error: 'Failed to update tank'})
            }
        }
        case 'DELETE': {
            if (!hasEditAccess('tanks', undefined, req)) {
                return res.status(401).json({error: 'Unauthorized'})
            }

            try {
                const { id } = req.body

                const tank = await prisma.tank.findUnique({
                    where: { id },
                    select: { current_volume: true, number: true }
                })
                if (!tank) {
                    return res.status(404).json({error: 'Tank not found'})
                }

                if (tank.current_volume > 0) {
                    return res.status(400).json({
                        error: `Cannot delete Tank ${tank.number}: Tank contains ${tank.current_volume.toLocaleString()} MT of inventory. Please empty the tank first.`
                    })
                }

                const hasInventoryTransactions = await prisma.inventoryTransaction.findFirst({
                    where: { tank_id: id }
                })
                if (hasInventoryTransactions) {
                    return res.status(400).json({
                        error: `Cannot delete Tank ${tank.number}: Tank has inventory transaction history. This would break audit trail.`
                    })
                }

                await prisma.tank.delete({
                    where: { id }
                })
                return res.status(200).json({message: 'Tank deleted successfully'})
            } catch (error) {
                console.error('Error deleting tank:', error)
                return res.status(500).json({error: 'Failed to delete tank'})
            }
        }
    }
    return res.status(405).json({error: 'Method not allowed'})
}

export default withAuthentication(handler)