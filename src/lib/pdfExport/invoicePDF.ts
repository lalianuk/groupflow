import jsPDF from 'jspdf'
import { invoiceStruct, currencyTypes } from '@/lib/interface'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter } from '@/lib/utils'
import store from '@/redux/store'
import { getCompanyList, getContactList, getPaymentList, getProjectList } from '../IO'
import { dataStore } from '@/redux/dataSlice'


export async function generateInvoicePDF(invoice: invoiceStruct) {

    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

    const projects = store.getState().data.projects
    if (!projects.didFetch) {
        const p = await getProjectList()
        store.dispatch(dataStore.setProjects(p))
    }
    const contacts = store.getState().data.contacts
    if (!contacts.didFetch) {
        const c = await getContactList()
        store.dispatch(dataStore.setContacts(c))
    }
    const companies = store.getState().data.companies
    if (!companies.didFetch) {
        const c = await getCompanyList()
        store.dispatch(dataStore.setCompanies(c))
    }
    const payments = store.getState().data.payments
    if (!payments.didFetch) {
        const p = await getPaymentList()
        store.dispatch(dataStore.setPayments(p))
    }

    const contact = contacts.data.find(c => c.id === invoice.contact_id)
    const company = companies.data.find(c => c.id === invoice.company_id)
    const project = projects.data.filter((project) =>
        Object.keys(invoice.project_allocations).includes(project.id!)
    )
    const scheduledPayments = payments.data.filter(p => p.invoice_id === invoice.id && p.is_future)
    const clearedPayments = payments.data.filter(p => p.invoice_id === invoice.id && !p.is_future)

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
    pdf.text(`${invoice.type.charAt(0).toUpperCase() + invoice.type.slice(1)} Invoice`, margin, yPos)
    pdf.text(invoice.number, pageWidth - margin, yPos+2, { align: 'right' })

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // Summary Section
    const summaryHeight = addSection(pdf, "Summary", [
        { label: "Status", value: invoice.status },
        { label: "Contact", value: contact?.name || "-" },
        { label: "Company", value: company?.name || "-" },
        { label: "Issue Date", value: new Date(invoice.date).toISOString().split('T')[0] },
        { label: "Due Date", value: new Date(invoice.due).toISOString().split('T')[0] },
        { label: "Description", value: invoice.item || "-" },
        { label: "Total Amount", value: currencyFormatter(currencyTypes.AED).format(invoice.amount) },
        { label: "Paid", value: currencyFormatter(currencyTypes.AED).format(invoice.paid) },
        { label: "Outstanding", value: currencyFormatter(currencyTypes.AED).format(invoice.outstanding) }
    ], yPos, margin, pageWidth)

    checkPageOverflow(summaryHeight)
    yPos += summaryHeight + 10

    // Project Information (if available)
    if (project && project.length > 0 && invoice.project_allocations) {
        addSection(pdf, "Linked Projects", [], yPos, margin, pageWidth)
        yPos += 5

        // Filter only projects that have allocations
        const projectRows = project
            .filter(project => invoice.project_allocations[project.id!] > 0)
            .map(project => ({
                'Project': `${project.number} - ${project.name}`,
                'Amount': currencyFormatter(currencyTypes.AED).format(invoice.project_allocations[project.id!] || 0)
            }))

        if (projectRows.length > 0) {
            const projectsHeight = 10 + (projectRows.length * 6) + 12
            yPos = checkPageOverflow(projectsHeight)

            const actualHeight = addTable(
                pdf,
                projectRows,
                yPos,
                margin,
                pageWidth,
                [0.7, 0.3],
                ['Project', 'Amount']
            )

            yPos += actualHeight + 10
        } else {
            pdf.text('No project allocations', margin + 10, yPos + 3)
            yPos += 13
        }
    }

    // Scheduled Payments Table
    addSection(pdf, "Scheduled Payments", [], yPos, margin, pageWidth)
    yPos += 5
    if (scheduledPayments.length > 0) {
        const rows = scheduledPayments.map(p => ({
            'Date': new Date(p.date).toISOString().split('T')[0],
            'Source': p.source || '',
            'Amount': currencyFormatter(currencyTypes.AED).format(p.amount)
        }))

        const paymentsHeight = 10 + (rows.length * 6) + 12
        yPos = checkPageOverflow(paymentsHeight)

        const actualHeight = addTable(
            pdf,
            rows,
            yPos,
            margin,
            pageWidth,
            [0.2, 0.5, 0.3],
            ['Date', 'Source', 'Amount']
        )

        yPos += actualHeight + 10
    } else {
        pdf.text('No scheduled payments', margin + 10, yPos + 3)
        yPos += 13
    }

    // Cleared Payments Table
    addSection(pdf, "Cleared Payments", [], yPos, margin, pageWidth)
    yPos += 8
    if (clearedPayments.length > 0) {
        const rows = clearedPayments.map(p => ({
            'Date': new Date(p.date).toISOString().split('T')[0],
            'Source': p.source || '',
            'Amount': currencyFormatter(currencyTypes.AED).format(p.amount)
        }))

        const paymentsHeight = 10 + (rows.length * 6) + 12
        yPos = checkPageOverflow(paymentsHeight)

        const actualHeight = addTable(
            pdf,
            rows,
            yPos,
            margin,
            pageWidth,
            [0.2, 0.5, 0.3],
            ['Date', 'Source', 'Amount']
        )

        yPos += actualHeight + 10
    } else {
        pdf.text('No cleared payments', margin + 10, yPos + 3)
        yPos += 13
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