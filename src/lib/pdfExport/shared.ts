import jsPDF from 'jspdf'

const DEFAULT_PDF_APP_NAME = 'GroupFlow'

function resolvePdfAppName(): string {
    if (typeof document === 'undefined') {
        return DEFAULT_PDF_APP_NAME
    }

    const title = document.title?.trim()
    return title || DEFAULT_PDF_APP_NAME
}

export function getPdfSystemLabel(): string {
    return `${resolvePdfAppName()} • System Generated`
}

export function getPdfFooterGeneratedText(date: Date = new Date()): string {
    return `${resolvePdfAppName()} • Generated on ${date.toLocaleString()}`
}

export function addSection(
    pdf: jsPDF,
    title: string,
    data: ({ label: string, value: string | number } | null)[],
    startY: number,
    margin: number,
    pageWidth: number
): number {
    const initialY = startY
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(11)
    pdf.text(title, margin, startY)

    pdf.setLineWidth(0.3)
    pdf.line(margin, startY + 2, pageWidth - margin, startY + 2)

    let y = startY + 10

    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(10)
    pdf.setLineWidth(0.1)

    data.forEach((item) => {
        if (!item) return
        pdf.setFont("helvetica", "bold")
        if (item.label) {
            pdf.text(`${item.label}:`, margin + 3, y)
        }
        pdf.setFont("helvetica", "normal")

        const text = String(item.value)
        const maxWidth = pageWidth - margin - 80
        const lines = pdf.splitTextToSize(text, maxWidth)

        lines.forEach((line: string | string[]) => {
            pdf.text(line, margin + 60, y)
            y += 4.5
        })
        y += 1.5
    })

    return y - initialY
}

export function addTable(
    pdf: jsPDF,
    data: any[],
    startY: number,
    margin: number,
    pageWidth: number,
    columnWidths: number[],
    columnNames: string[],
    footer?: string,
    align?: ('left' | 'right' | 'center')[],
    options?: {
        boldLastRow?: boolean
        lastRowLine?: boolean
        footerAlignment?: 'left' | 'right' | 'center'
        footerBottom?: boolean
    }
): number {
    const initialY = startY
    const reducedMargin = margin + 3
    const tableWidth = pageWidth - (reducedMargin * 2)
    const pageHeight = pdf.internal.pageSize.height
    const rowHeight = 7

    let y = startY + 5

    // Helper function to draw header
    const drawHeader = (yPosition: number) => {
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(11)
        let x = reducedMargin
        columnNames.forEach((name, index) => {
            pdf.text(name, x, yPosition)
            x += columnWidths[index] * tableWidth
        })
        pdf.line(reducedMargin, yPosition + 2, pageWidth - reducedMargin, yPosition + 2)
        pdf.setFont("helvetica", "normal")
        pdf.setFontSize(10)
        return yPosition + 7
    }

    y = drawHeader(y)

    for (let i = 0; i < data.length; i++) {
        const item = data[i]

        // Calculate maximum number of lines in this row, clamped to 2
        let maxLines = 1
        columnNames.forEach((name, index) => {
            const columnWidth = columnWidths[index] * tableWidth
            const columnMargin = 2
            const text = String(item[name])
            const lines = text.split('\n')
            const wrappedLines = lines.flatMap(line => {
                return pdf.splitTextToSize(line, columnWidth - (columnMargin * 2))
            }).slice(0, 2) // Clamp to 2 lines
            maxLines = Math.max(maxLines, wrappedLines.length)
        })

        const dynamicRowHeight = rowHeight * Math.min(maxLines, 2)

        // Check if we need a new page
        if (y + dynamicRowHeight > pageHeight - margin) {
            pdf.addPage()
            y = margin + 10
            y = drawHeader(y)
        }

        // Set bold for last row if specified
        if (options?.boldLastRow && i === data.length - 1) {
            pdf.setFont("helvetica", "bold")
        }

        let x = reducedMargin
        columnNames.forEach((name, index) => {
            const columnWidth = columnWidths[index] * tableWidth
            const columnMargin = 2
            const text = String(item[name])
            const lines = text.split('\n')
            const wrappedLines = lines.flatMap(line => {
                return pdf.splitTextToSize(line, columnWidth - (columnMargin * 2))
            }).slice(0, 2) // Clamp to 2 lines

            // Calculate x position based on alignment
            let xPosition = x
            if (align && align[index]) {
                const alignment = align[index]
                xPosition = x + columnMargin
                if (alignment === 'right') {
                    xPosition = x + columnWidth - columnMargin
                } else if (alignment === 'center') {
                    xPosition = x + columnWidth / 2
                }
            } else if (index === columnNames.length - 1) {
                xPosition = x + columnWidth - columnMargin
            }

            // Draw each line of text
            wrappedLines.forEach((line, lineIndex) => {
                const yPosition = y + (lineIndex * 4.5)
                if (align && align[index]) {
                    pdf.text(line, xPosition, yPosition, { align: align[index] })
                } else if (index === columnNames.length - 1) {
                    pdf.text(line, xPosition, yPosition, { align: 'right' })
                } else {
                    pdf.text(line, xPosition, yPosition)
                }
            })
            x += columnWidth
        })

        pdf.setFont("helvetica", "normal")
        y += dynamicRowHeight
    }

    if (footer) {
        if (y + 6 > pageHeight - margin) {
            pdf.addPage()
            y = margin + 10
        }

        // Add line under the last row if specified
        if (options?.lastRowLine) {
            pdf.setLineWidth(0.3)
            pdf.line(reducedMargin, y - rowHeight + 2, pageWidth - reducedMargin, y - rowHeight + 2)
            pdf.setLineWidth(0.1)
        }

        y += 1
        pdf.setFont("helvetica", "bold")

        // Footer text positioning remains the same
        if (options?.footerAlignment === 'right') {
            pdf.text(footer, pageWidth - reducedMargin, y, { align: 'right' })
        } else if (options?.footerAlignment === 'center') {
            pdf.text(footer, pageWidth / 2, y, { align: 'center' })
        } else {
            pdf.text(footer, margin, y)
        }

        // Draw two lines under the footer if specified
        if (options?.footerBottom) {
            pdf.setLineWidth(0.3)
            pdf.line(reducedMargin, y + 2, pageWidth - reducedMargin, y + 2)
            pdf.line(reducedMargin, y + 3, pageWidth - reducedMargin, y + 3)
        }
        y += 5
    }

    return y - initialY
}
