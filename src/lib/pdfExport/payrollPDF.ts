import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { payrollStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'
import { dataStore } from '@/redux/dataSlice'
import store from '@/redux/store'
import { getEmployeeList } from '../IO'

const formatter = currencyFormatter(currencyTypes.AED)

export async function generatePayrollPDF(payroll: payrollStruct) {
    const pdf = new jsPDF({
        format: 'a4',
        unit: 'mm'
    })

    const employees = store.getState().data.employees
    if (!employees.didFetch) {
        const e = await getEmployeeList()
        store.dispatch(dataStore.setEmployees(e))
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
    pdf.text(`${payroll.period_description} Payroll Report`, margin, yPos)

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    const duration = Math.ceil((new Date(payroll.period_end).getTime() - new Date(payroll.period_start).getTime()) / (1000 * 60 * 60 * 24))

    const periodInfoHeight = addSection(pdf, "Period Information", [
        { label: "Period Start", value: new Date(payroll.period_start).toISOString().split('T')[0] },
        { label: "Period End", value: new Date(payroll.period_end).toISOString().split('T')[0] },
        { label: "Payment Date", value: new Date(payroll.payment_date).toISOString().split('T')[0] },
        { label: "Duration", value: `${duration} days` }
    ], yPos, margin, pageWidth)

    checkPageOverflow(periodInfoHeight)
    yPos += periodInfoHeight + 10

    const financialSummaryHeight = addSection(pdf, "Financial Summary", [
        { label: "Total Employees", value: payroll.employees.length.toString() },
        { label: "Total Amount", value: formatter.format(payroll.total_amount) },
        { label: "Average per Employee", value: formatter.format(payroll.total_amount / payroll.employees.length) }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(financialSummaryHeight)
    yPos += financialSummaryHeight + 10

    if (payroll.employees.length > 0) {
        addSection(pdf, "Employee Payroll Details", [], yPos, margin, pageWidth)
        yPos += 5

        const employeeData = payroll.employees.map(pe => {
            const employee = employees.data.find(emp => emp.id === pe.employee_id)
            const employeeName = employee ? `${employee.first_name} ${employee.last_name}` : 'Unknown'
            const companyName = employee?.company?.name || 'N/A'

            return {
                'Employee': employeeName,
                'Company': companyName,
                'Net Amount': formatter.format(pe.net_amount)
            }
        })

        const employeeTableHeight = 10 + (employeeData.length * 6) + 12
        yPos = checkPageOverflow(employeeTableHeight)

        const actualHeight = addTable(
            pdf,
            employeeData,
            yPos,
            margin,
            pageWidth,
            [0.4, 0.3, 0.3],
            ['Employee', 'Company', 'Net Amount']
        )

        yPos += actualHeight + 10
    }

    if (payroll.notes) {
        const notesHeight = addSection(pdf, "Additional Notes", [
            { label: "", value: payroll.notes }
        ], yPos, margin, pageWidth)

        yPos = checkPageOverflow(notesHeight)
        yPos += notesHeight + 10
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