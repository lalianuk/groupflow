import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { invoiceStruct, paymentStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import { dataStore } from '@/redux/dataSlice'
import store from '@/redux/store'
import { getCompanyList, getInvoiceList, getPaymentList } from '../IO'

export async function generatePaymentPDF(payment: paymentStruct) {

    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

    const companies = store.getState().data.companies
    if (!companies.didFetch) {
        const c = await getCompanyList()
        store.dispatch(dataStore.setCompanies(c))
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
    const payments = store.getState().data.payments
    if (!payments.didFetch) {
        const p = await getPaymentList()
        store.dispatch(dataStore.setPayments(p))
    }

    const company = companies.data.find(c => c.id === payment.company_id)
    let linkedInvoices: invoiceStruct[] = []
    let linkedPayments: paymentStruct[] = []
    if (payment.invoice_id) {
        linkedPayments = [payment]
        linkedInvoices = [...sales.data, ...purchases.data]
            .filter(invoice => invoice.id === payment.invoice_id)
    } else {
        linkedPayments = payments.data
            .filter(p => p.payment_group_id?.includes(payment.id))!
        linkedInvoices = [...sales.data, ...purchases.data]
            .filter(invoice => linkedPayments.some(p => p.invoice_id === invoice.id))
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

    // Header
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Payment Details", margin, yPos)

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // Map payment direction to description
    const paymentTypeDescription = {
        'pay-in': 'Payment Received',
        'pay-out': 'Payment Issued',
        'refund-in': 'Refund Received',
        'refund-out': 'Refund Issued'
    }[payment.direction] || 'Unknown'

    // Determine labels based on payment type
    const getFormLabels = () => {
        switch (payment.direction) {
            case 'pay-in': return { paidBy: 'Received By', contact: 'Paid by' }
            case 'pay-out': return { paidBy: 'Paid by', contact: 'Paid To' }
            case 'refund-in': return { paidBy: 'Refund Received By', contact: 'Refund Issued By' }
            case 'refund-out': return { paidBy: 'Refund Issued By', contact: 'Refund Issued To' }
        }
        return { paidBy: 'Error', contact: 'Error' }
    }

    const labels = getFormLabels()

    // Payment Information Section
    const paymentInfoHeight = addSection(pdf, "Payment Information", [
        { label: "Type", value: paymentTypeDescription },
        { label: labels.contact, value: payment.contact || "-" },
        { label: labels.paidBy, value: company?.name || "-" },
        { label: "Payment Date", value: payment.date },
        { label: "Amount", value: currencyFormatter(currencyTypes.AED).format(Math.abs(payment.amount)) },
        { label: "Description", value: payment.source || "-" },
        { label: "Payment Category", value: payment.invoiceNumber === 'On Account' ? "Payment on Account" : "Invoice Payment" }
    ], yPos, margin, pageWidth)

    checkPageOverflow(paymentInfoHeight)
    yPos += paymentInfoHeight + 10

    // Related Invoices Table
    if (linkedInvoices.length > 0) {
        addSection(pdf, "Related Invoices", [], yPos, margin, pageWidth)
        yPos += 5

        const invoiceData = linkedInvoices.map(invoice => ({
            'Invoice Number': invoice.number,
            'Date': new Date(invoice.date).toISOString().split('T')[0],
            'Total Amount': currencyFormatter(currencyTypes.AED).format(invoice.amount),
            'Allocated Amount': currencyFormatter(currencyTypes.AED).format(
                Math.abs(linkedPayments.reduce((acc, curr) => acc + curr.amount, 0))
            )
        }))

        const invoicesHeight = 10 + (invoiceData.length * 6) + 12
        yPos = checkPageOverflow(invoicesHeight)

        const actualHeight = addTable(
            pdf,
            invoiceData,
            yPos,
            margin,
            pageWidth,
            [0.25, 0.25, 0.25, 0.25],
            ['Invoice Number', 'Date', 'Total Amount', 'Allocated Amount']
        )

        yPos += actualHeight + 10
    }

    // Footer on all pages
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