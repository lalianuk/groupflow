import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { bankAccountStruct, ledgerStruct, currencyTypes } from '../interface'
import { currencyFormatter } from '../utils'

interface AccountInfo {
    account: string
    dateRange: {
        start: Date
        end: Date
    }
}

export function generateBankStatementPDF(
    data: bankAccountStruct[] | ledgerStruct[],
    currency: currencyTypes,
    accountInfo: AccountInfo
) {
    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

    const formatter = currencyFormatter(currency)
    const pageWidth = pdf.internal.pageSize.width
    const pageHeight = pdf.internal.pageSize.height
    const margin = 20
    let yPos = margin

    // Header
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Bank Statement", margin, yPos)

    yPos += 5
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)
    yPos += 10

    // Financial Summary
    const totalCredits = data.reduce((sum, row) => sum + (row.amount > 0 ? row.amount : 0), 0)
    const totalDebits = data.reduce((sum, row) => sum + (row.amount < 0 ? Math.abs(row.amount) : 0), 0)
    const netPosition = totalCredits - totalDebits

    const summaryHeight = addSection(pdf, "Summary", [
        {
            label: "Account",
            value: accountInfo.account
        },
        {
            label: "Period",
            value: `${accountInfo.dateRange.start.toISOString().split('T')[0]} To  ${accountInfo.dateRange.end.toISOString().split('T')[0]}`
        },
        {
            label: "Total Credits",
            value: formatter.format(totalCredits).replace(currency, '').trim()
        },
        {
            label: "Total Debits",
            value: formatter.format(totalDebits).replace(currency, '').trim()
        },
        {
            label: "Net Position",
            value: formatter.format(netPosition).replace(currency, '').trim()
        }
    ], yPos, margin, pageWidth)

    yPos += summaryHeight + 10

    // Transactions
    const tableData = data.map(row => ({
        Date: new Date(row.date).toISOString().split('T')[0],
        Description: row.description,
        [`Debit (${currency})`]: row.amount < 0 ? formatter.format(Math.abs(row.amount)).replace(currency, '').trim() : '-',
        [`Credit (${currency})`]: row.amount > 0 ? formatter.format(row.amount).replace(currency, '').trim() : '-',
        [`Balance (${currency})`]: formatter.format(row.balance).replace(currency, '').trim()
    }))

    addTable(
        pdf,
        tableData,
        yPos,
        margin,
        pageWidth,
        [0.15, 0.35, 0.15, 0.15, 0.2],
        ['Date', 'Description', `Debit (${currency})`, `Credit (${currency})`, `Balance (${currency})`],
        undefined,
        ['left', 'left', 'right', 'right', 'right']
    )

    // Footer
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

    return pdf
}