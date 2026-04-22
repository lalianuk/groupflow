import jsPDF from 'jspdf'
import { companyStruct } from '@/lib/interface'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'

export function generateCompanyPDF(company: companyStruct) {
    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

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
    pdf.text("Company Report", margin, yPos)
    pdf.text(company.name, pageWidth - margin, yPos+2, { align: 'right' })

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    const companyInfoHeight = addSection(pdf, "Company Information", [
        { label: "Authority", value: company.authority || "" },
        { label: "Owner", value: company.owner },
        { label: "VAT Registration", value: company.vat_reg || "-" },
        { label: "Tax Registration", value: company.ctax_reg || "-" },
        { label: "Website", value: company.website || "-" }
    ], yPos, margin, pageWidth)

    checkPageOverflow(companyInfoHeight)
    yPos += companyInfoHeight + 10

    const daysUntilExpiry = getDaysUntilExpiry(company.license_expiry)
    const isExpired = new Date(company.license_expiry) <= new Date()

    const licenseInfoHeight = addSection(pdf, "License Information", [
        { label: "Issue Date", value: new Date(company.license_issue).toISOString().split('T')[0] },
        { label: "Expiry Date", value: new Date(company.license_expiry).toISOString().split('T')[0] },
        { label: "Status", value: isExpired ? "Expired" : "Active" },
        { label: "Days Until Expiry", value: `${daysUntilExpiry} days` }
    ], yPos, margin, pageWidth)

    checkPageOverflow(licenseInfoHeight)
    yPos += licenseInfoHeight + 10

    if (company.bank_accounts && company.bank_accounts.length > 0) {
        const bankAccounts = company.bank_accounts.map(account => ({
            'Bank Name': account.bank_name,
            'Currency': account.currency,
            'IBAN': account.iban
        }))

        const bankAccountsHeight = 10 + (bankAccounts.length * 6) + 12
        yPos = checkPageOverflow(bankAccountsHeight)

        addSection(pdf, "Bank Accounts", [], yPos, margin, pageWidth)
        yPos += 5
        const actualHeight = addTable(
            pdf,
            bankAccounts,
            yPos,
            margin,
            pageWidth,
            [0.3, 0.2, 0.5],
            ['Bank Name', 'Currency', 'IBAN']
        )

        yPos += actualHeight + 10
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

function getDaysUntilExpiry(expiryDate: number): number {
    const today = new Date()
    const expiry = new Date(expiryDate)
    const diffTime = expiry.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}
