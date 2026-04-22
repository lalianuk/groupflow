import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter, groupPaymentsByParent } from '../utils'
import store from '@/redux/store'
import { dataStore } from '@/redux/dataSlice'
import { getPaymentList, getInvoiceList } from '../IO'
import { contactStruct, invoiceStatusTypes, currencyTypes } from '@/lib/interface'

const formatter = currencyFormatter(currencyTypes.AED)

export async function generateContactSOA(contact: contactStruct) {

    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

    const payments = store.getState().data.payments
    if (!payments.didFetch) {
        const c = await getPaymentList()
        store.dispatch(dataStore.setPayments(c))
    }
    const sales = store.getState().data.sales
    if (!sales.didFetch) {
        const s = await getInvoiceList('sale')
        store.dispatch(dataStore.setSales(s))
    }
    const purchases = store.getState().data.purchases
    if (!purchases.didFetch) {
        const p = await getInvoiceList('purchase')
        store.dispatch(dataStore.setPurchases(p))
    }


    const pageWidth = pdf.internal.pageSize.width
    const pageHeight = pdf.internal.pageSize.height
    const margin = 20
    let yPos = margin

    const checkPageOverflow = (contentHeight: number) => {
        if (yPos + contentHeight > pageHeight - margin) {
            pdf.addPage()
            return margin
        }
        return yPos
    }

    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    const headerTitle = "Contact Statement of Account"
    pdf.text(headerTitle, margin, yPos)

    const titleWidth = pdf.getTextWidth(headerTitle)
    const nameWidth = pdf.getTextWidth(contact.name || '')
    const gap = 8
    const availableRight = pageWidth - margin - (margin + titleWidth + gap)

    if (nameWidth <= availableRight) {
        pdf.text(contact.name, pageWidth - margin, yPos + 2, { align: 'right' })
        yPos += 5
    } else {
        const nameLines = pdf.splitTextToSize(contact.name, pageWidth - 2 * margin)
        yPos += 6
        pdf.text(nameLines, margin, yPos)
        if (Array.isArray(nameLines) && nameLines.length > 1) {
            yPos += (nameLines.length - 1) * 5
        }
        yPos += 3
    }
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    const salesInvoices = sales.data.filter(inv => inv.contact_id === contact.id)
    const purchaseInvoices = purchases.data.filter(inv => inv.contact_id === contact.id)
    const totalSalesInvoiced = salesInvoices.reduce((sum, inv) => sum + inv.amount, 0)
    const totalPurchasesInvoiced = purchaseInvoices.reduce((sum, inv) => sum + inv.amount, 0)

    const allPayments = payments.data.filter(p => p.contact_id === contact.id)
    const totalPaymentsOnAccount = allPayments
        .filter(p => p.on_account)
        .reduce((sum, p) => sum + p.amount, 0)
    const assignedPaymentsOnAccount = allPayments
        .filter(p => p.on_account && p.invoice_id)
        .map(p => Object.values(p.assignments || {}).reduce((a, b) => a + b, 0))
        .reduce((sum, amount) => sum + amount, 0)
    const unappliedPaymentsOnAccount = Math.max(
        totalPaymentsOnAccount - assignedPaymentsOnAccount,
        0
    )

    const nonRefundedSales = sales.data
        .filter(inv => inv.status !== invoiceStatusTypes.refund)
        .map(inv => inv.id)
    const nonRefundedPurchases = purchaseInvoices
        .filter(inv => inv.status !== invoiceStatusTypes.refund)
        .map(inv => inv.id)
    const salesPayments = allPayments
        .filter(p => p.invoice_id && nonRefundedSales.includes(p.invoice_id))
        .reduce((sum, p) => sum + p.amount, 0)
    const purchasePayments = allPayments
        .filter(p => p.invoice_id && nonRefundedPurchases.includes(p.invoice_id))
        .reduce((sum, p) => sum + p.amount, 0)

    const salesRefunds = salesInvoices
        .filter(inv => inv.status === invoiceStatusTypes.refund)
        .reduce((sum, inv) => sum + inv.amount, 0)
    const purchaseRefunds = purchaseInvoices
        .filter(inv => inv.status === invoiceStatusTypes.refund)
        .reduce((sum, inv) => sum + inv.amount, 0)

    const salesOutstanding = totalSalesInvoiced - salesPayments - salesRefunds
    const purchasesOutstanding = totalPurchasesInvoiced - purchasePayments - purchaseRefunds
    const netPosition = salesOutstanding -
        purchasesOutstanding - unappliedPaymentsOnAccount

    if (contact.type === 'both') {
        const financialSummaryHeight = addSection(pdf, "Financial Summary", [
            {
                label: "Sales - Total Invoiced",
                value: formatter.format(totalSalesInvoiced)
            },
            {
                label: "Sales - Total Paid",
                value: formatter.format(salesPayments)
            },
            (salesRefunds > 0 ?
                {
                    label: "Sales - Refunded",
                    value: formatter.format(salesRefunds)
                }
            : null),
            {
                label: "Sales - Outstanding",
                value: formatter.format(salesOutstanding)
            },
            {
                label: "Purchases - Total Invoiced",
                value: formatter.format(totalPurchasesInvoiced)
            },
            {
                label: "Purchases - Total Paid",
                value: formatter.format(purchasePayments)
            },
            (purchaseRefunds > 0 ?
                {
                    label:  "Purchases - Refunded",
                    value: purchaseRefunds ? formatter.format(purchaseRefunds) : '-'
                }
            : null),
            {
                label: "Purchases - Outstanding",
                value: formatter.format(purchasesOutstanding)
            },
            {
                label: "Payments on Account",
                value: totalPaymentsOnAccount ? formatter.format(totalPaymentsOnAccount) : '-'
            },
            {
                label: "Net Position",
                value: formatter.format(netPosition)
            }
        ], yPos, margin, pageWidth)

        checkPageOverflow(financialSummaryHeight)
        yPos += financialSummaryHeight + 10
    } else {
        const financialSummaryHeight = addSection(pdf, "Financial Summary", [
            {
                label: "Total Invoiced",
                value: contact.invoiced ? formatter.format(contact.invoiced) : '-'
            },
            {
                label: "Total Paid",
                value: formatter.format(contact.total_payments)
            },
            ((purchaseRefunds + salesRefunds) > 0 ?
                {
                    label: "Refunded",
                    value: formatter.format(purchaseRefunds + salesRefunds)
                }
            : null),
            {
                label: "Outstanding Balance",
                value: contact.outstanding ? formatter.format(contact.outstanding) : '-'
            },
            {
                label: "Planned Payments",
                value: contact.total_planned ? formatter.format(contact.total_planned) : '-'
            },
            {
                label: "Payments on Account",
                value: totalPaymentsOnAccount ? formatter.format(totalPaymentsOnAccount) : '-'
            },
            {
                label: "Net Position",
                value: formatter.format(netPosition)
            }
        ], yPos, margin, pageWidth)

        checkPageOverflow(financialSummaryHeight)
        yPos += financialSummaryHeight + 10
    }


    const transactions: { date: string; description: string; debit: number; credit: number }[] = []

    const combinedInvoices = [...salesInvoices, ...purchaseInvoices]

    if (combinedInvoices.length > 0) {
        combinedInvoices.forEach(invoice => {
            const isDebit = invoice.type === 'sale'
            const isRefund = invoice.status === invoiceStatusTypes.refund

            transactions.push({
                date: new Date(invoice.date).toISOString().split('T')[0],
                description: invoice.number,
                debit: isDebit ? invoice.amount : 0,
                credit: isDebit ? 0 : Math.abs(invoice.amount)
            })

            if (isRefund) {
                transactions.push({
                    date: new Date(invoice.date).toISOString().split('T')[0],
                    description: `${invoice.number} - Refund`,
                    debit: isDebit ? (isRefund ? 0 : invoice.amount) : (isRefund ? invoice.amount : 0),
                    credit: isDebit ? (isRefund ? invoice.amount : 0) : (isRefund ? 0 : invoice.amount)
                })
            }
        })
    }

    const groupedPayments = groupPaymentsByParent(allPayments)

    groupedPayments.forEach(({ payment, allocations, totalAmount }) => {
        if (totalAmount === 0) return

        const isCredit = payment.direction === 'pay-in' || payment.direction === 'refund-in'

        const invoiceAllocations = allocations.filter(allocation => allocation.invoiceId)
        let referenceLabel = ''

        if (invoiceAllocations.length === 1) {
            referenceLabel = invoiceAllocations[0].invoiceNumber || invoiceAllocations[0].invoiceId || ''
        } else if (invoiceAllocations.length > 1) {
            referenceLabel = 'On Account'
        } else if (payment.invoice_id) {
            referenceLabel = payment.invoiceNumber || payment.invoice_id
        } else if (payment.on_account) {
            referenceLabel = 'On Account'
        }

        const baseDescription = payment.source || (payment.on_account ? 'Payment on Account' : 'Payment')
        const description = referenceLabel && referenceLabel !== baseDescription
            ? `${baseDescription} - ${referenceLabel}`
            : baseDescription

        transactions.push({
            date: new Date(payment.date).toISOString().split('T')[0],
            description,
            debit: isCredit ? 0 : totalAmount,
            credit: isCredit ? totalAmount : 0
        })
    })

    transactions.sort((a, b) => {
        const dateCompare = new Date(a.date).getTime() - new Date(b.date).getTime()
        if (dateCompare === 0) {
            if (a.credit !== b.credit) return b.credit - a.credit
            return 0
        }
        return dateCompare
    })

    let runningBalance = 0
    const transactionData = transactions.map(transaction => {
        runningBalance += transaction.debit - transaction.credit
        return {
            Date: transaction.date,
            Description: transaction.description,
            ' Debit (AED)': transaction.debit ? formatter.format(transaction.debit).replace('AED', '') : '-',
            ' Credit (AED)': transaction.credit ? formatter.format(transaction.credit).replace('AED', '') : '-',
            ' Balance (AED)': formatter.format(runningBalance).replace('AED', '')
        }
    })

    transactionData.reverse()

    addSection(pdf, "Transaction History", [], yPos, margin, pageWidth)
    yPos += 5

    addTable(
        pdf,
        transactionData,
        yPos,
        margin,
        pageWidth,
        [0.15, 0.25, 0.2, 0.2, 0.2],
        ['Date', 'Description', ' Debit (AED)', ' Credit (AED)', ' Balance (AED)'],
        undefined,
        ['left', 'left', 'right', 'right', 'right']
    )

    const totalPages = pdf.getNumberOfPages()
    for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i)
        pdf.setFont("times", 'normal')
        pdf.setFontSize(9)
        pdf.text(
            getPdfFooterGeneratedText(),
            margin,
            pageHeight - 10
        )
        pdf.text(
            `Page ${i} of ${totalPages}`,
            pageWidth - margin,
            pageHeight - 10,
            { align: 'right' }
        )
    }

    const blobUrl = pdf.output('bloburl')
    window.open(blobUrl, '_blank')
}
