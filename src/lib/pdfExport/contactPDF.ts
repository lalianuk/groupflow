import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter, groupPaymentsByParent } from '../utils'
import { dataStore } from '@/redux/dataSlice'
import store from '@/redux/store'
import { contactStruct, invoiceStatusTypes, currencyTypes } from '@/lib/interface'
import { getInvoiceList, getPaymentList } from '../IO'

const formatter = currencyFormatter(currencyTypes.AED)

export async function generateContactPDF(contact: contactStruct) {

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
    const headerTitle = "Contact Report"
    pdf.text(headerTitle, margin, yPos)

    const titleWidth = pdf.getTextWidth(headerTitle)
    const nameWidth = pdf.getTextWidth(contact.name || '')
    const gap = 8
    const availableRight = pageWidth - margin - (margin + titleWidth + gap)

    if (nameWidth <= availableRight) {
        pdf.text(contact.name, pageWidth - margin, yPos + 2, { align: 'right' })
    } else {
        const nameLines = pdf.splitTextToSize(contact.name, pageWidth - 2 * margin)
        yPos += 6
        pdf.text(nameLines, margin, yPos)
        if (Array.isArray(nameLines) && nameLines.length > 1) {
            yPos += (nameLines.length - 1) * 5
        }
        yPos += 3
    }

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)


    const type = contact.type === 'both'
    ? 'Supplier & Customer'
    : contact.type.charAt(0).toUpperCase() + contact.type.slice(1)

    yPos += 10

    const contactInfoHeight = addSection(pdf, "Contact Information", [
        { label: "Contact Name", value: contact.contact_name || "-" },
        { label: "Contact Email", value: contact.contact_email || "-" },
        { label: "Contact Number", value: contact.contact_number || "-" },
        { label: "Type", value: type },
        { label: "Notes", value: contact.notes || "-" }
    ], yPos, margin, pageWidth)

    checkPageOverflow(contactInfoHeight)
    yPos += contactInfoHeight + 10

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
                value: contact.total_payments ? formatter.format(contact.total_payments) : '-'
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

    if (salesInvoices.length > 0 || purchaseInvoices.length > 0) {
        const recentInvoices = [...salesInvoices, ...purchaseInvoices]
            .map(invoice => {
                return {
                    invoice,
                    outstanding: invoice.outstanding,
                    displayData: {
                        'Number': invoice.number,
                        'Date': new Date(invoice.date).toISOString().split('T')[0],
                        'Amount (AED)': formatter.format(invoice.amount).replace('AED', ''),
                        'Outstanding (AED)': formatter.format(invoice.outstanding).replace('AED', ''),
                        'Status': invoice.status
                    }
                }
            })
            .filter(inv => inv.outstanding > 0)
            .sort((a, b) => b.outstanding - a.outstanding)
            .slice(0, 10)
            .map(({ displayData }) => displayData)

        const recentInvoicesHeight = 10 + (recentInvoices.length * 6) + 12
        yPos = checkPageOverflow(recentInvoicesHeight)

        addSection(pdf, "Outstanding Invoices", [], yPos, margin, pageWidth)
        yPos += 5
        const actualHeight = addTable(
            pdf,
            recentInvoices,
            yPos,
            margin,
            pageWidth,
            [0.2, 0.2, 0.15, 0.25, 0.2],
            ['Date', 'Number', 'Status', 'Amount (AED)', 'Outstanding (AED)'],
            `* Showing 10 most outstanding invoices`,
            ['left', 'left', 'right', 'right']
        )

        yPos += actualHeight + 10
    }

    if (allPayments.length > 0) {
        const groupedPayments = groupPaymentsByParent(allPayments)
            .sort((a, b) => new Date(b.payment.date).getTime() - new Date(a.payment.date).getTime())
            .slice(0, 10)

        const mergedPayments = groupedPayments.map(({ payment, allocations, totalAmount }) => {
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

            const sourceBase = payment.source || referenceLabel || (payment.on_account ? 'On Account' : '-')
            const sourceDisplay = referenceLabel && payment.source && referenceLabel !== payment.source
                ? `${payment.source}\n${referenceLabel}`
                : sourceBase

            return {
                'Date': new Date(payment.date).toISOString().split('T')[0],
                'Source': sourceDisplay,
                'Amount (AED)': formatter.format(totalAmount).replace('AED', ''),
                'Type': payment.direction === 'pay-in' || payment.direction === 'refund-in' ? 'CR' : 'DB'
            }
        })

        if (mergedPayments.length > 0) {
            const paymentsHeight = 10 + (mergedPayments.length * 6) + 12
            yPos = checkPageOverflow(paymentsHeight)

            addSection(pdf, "Recent Payments", [], yPos, margin, pageWidth)
            yPos += 5

            const actualHeight = addTable(
                pdf,
                mergedPayments,
                yPos,
                margin,
                pageWidth,
                [0.2, 0.5, 0.2, 0.1],
                ['Date', 'Source', 'Amount (AED)', 'Type'],
                `* Showing 10 most recent payments`,
                ['left', 'left', 'right', 'right']
            )

            yPos += actualHeight + 10
        }
    }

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
