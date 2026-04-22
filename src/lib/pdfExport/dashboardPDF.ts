import jsPDF from 'jspdf'
import { dashboardExportStruct, currencyTypes } from '@/lib/interface'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter } from '@/lib/utils'

export function generateDashboardPDF(data: dashboardExportStruct) {
    const pdf = new jsPDF({ format: 'a4', unit: 'mm' })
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
    pdf.text("Summary Report", margin, yPos)

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // Bank Account Balances
    const bankBalances = Object.entries(data.bankAccounts)
        .map(([accountId, transactions]) => {
            const accountMeta = data.bankAccountMeta[accountId]
            const sortedTransactions = [...transactions].sort((a, b) =>
                new Date(b.date).getTime() - new Date(a.date).getTime()
            )
            const balance = sortedTransactions.length > 0 ? sortedTransactions[0].balance : 0
            const asOfDate = sortedTransactions.length > 0
                ? new Date(sortedTransactions[0].date).toISOString().split('T')[0]
                : '-'

            const currency = accountMeta?.currency || currencyTypes.AED
            const formatter = currencyFormatter(currency)

            return {
                'Account': accountMeta?.display_name || accountId,
                'Balance': balance === 0 ? '-' : formatter.format(balance),
                'As Of': asOfDate,
                currency: currency,
                rawBalance: balance
            }
        })
        .sort((a, b) => a.Account.localeCompare(b.Account))

    addSection(pdf, "Bank Account Balances", [], yPos, margin, pageWidth)
    yPos += 5

    const bankTableHeight = addTable(
        pdf,
        bankBalances.map(({ currency, rawBalance, ...rest }) => rest), // Remove internal fields
        yPos,
        margin,
        pageWidth,
        [0.4, 0.3, 0.3],
        ['Account', 'Balance', 'As Of'],
        undefined,
        ['left', 'right', 'left']
    )

    yPos += bankTableHeight + 10

    // Currency Totals for Bank Balances
    const bankCurrencyTotalsMap = new Map<currencyTypes, number>()
    bankBalances.forEach(account => {
        const current = bankCurrencyTotalsMap.get(account.currency) || 0
        bankCurrencyTotalsMap.set(account.currency, current + account.rawBalance)
    })

    const bankCurrencyTotalData = Array.from(bankCurrencyTotalsMap.entries()).map(([currency, total]) => {
        const formatter = currencyFormatter(currency)
        return {
            'Currency': currency,
            'Total': formatter.format(total)
        }
    })

    if (bankCurrencyTotalData.length > 0) {
        yPos = checkPageOverflow(50)
        addSection(pdf, "Bank Account Currency Totals", [], yPos, margin, pageWidth)
        yPos += 5

        const bankCurrencyTableHeight = addTable(
            pdf,
            bankCurrencyTotalData,
            yPos,
            margin,
            pageWidth,
            [0.6, 0.4],
            ['Currency', 'Total'],
            undefined,
            ['left', 'right']
        )

        yPos += bankCurrencyTableHeight + 15
    }

    // Ledger Account Balances
    const ledgerBalances = Object.entries(data.ledgerAccounts)
        .map(([accountId, transactions]) => {
            const accountMeta = data.ledgerAccountMeta[accountId]
            const sortedTransactions = [...transactions].sort((a, b) =>
                new Date(b.date).getTime() - new Date(a.date).getTime()
            )
            const balance = sortedTransactions.length > 0 ? sortedTransactions[0].balance : 0
            const asOfDate = sortedTransactions.length > 0
                ? new Date(sortedTransactions[0].date).toISOString().split('T')[0]
                : '-'

            const currency = accountMeta?.currency || currencyTypes.AED
            const formatter = currencyFormatter(currency)

            return {
                'Account': accountMeta?.display_name || accountId,
                'Balance': balance === 0 ? '-' : formatter.format(balance),
                'As Of': asOfDate,
                currency: currency,
                rawBalance: balance
            }
        })
        .sort((a, b) => a.Account.localeCompare(b.Account))

    if (ledgerBalances.length > 0) {
        yPos = checkPageOverflow(50)
        addSection(pdf, "Ledger Account Balances", [], yPos, margin, pageWidth)
        yPos += 5

        const ledgerTableHeight = addTable(
            pdf,
            ledgerBalances.map(({ currency, rawBalance, ...rest }) => rest),
            yPos,
            margin,
            pageWidth,
            [0.4, 0.3, 0.3],
            ['Account', 'Balance', 'As Of'],
            undefined,
            ['left', 'right', 'left']
        )

        yPos += ledgerTableHeight + 10

        // Currency Totals for Ledger Balances
        const ledgerCurrencyTotalsMap = new Map<currencyTypes, number>()
        ledgerBalances.forEach(account => {
            const current = ledgerCurrencyTotalsMap.get(account.currency) || 0
            ledgerCurrencyTotalsMap.set(account.currency, current + account.rawBalance)
        })

        const ledgerCurrencyTotalData = Array.from(ledgerCurrencyTotalsMap.entries()).map(([currency, total]) => {
            const formatter = currencyFormatter(currency)
            return {
                'Currency': currency,
                'Total': formatter.format(total)
            }
        })

        if (ledgerCurrencyTotalData.length > 0) {
            yPos = checkPageOverflow(50)
            addSection(pdf, "Ledger Account Currency Totals", [], yPos, margin, pageWidth)
            yPos += 5

            const ledgerCurrencyTableHeight = addTable(
                pdf,
                ledgerCurrencyTotalData,
                yPos,
                margin,
                pageWidth,
                [0.6, 0.4],
                ['Currency', 'Total'],
                undefined,
                ['left', 'right']
            )

            yPos += ledgerCurrencyTableHeight + 10
        }
    }

    // Add page numbers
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