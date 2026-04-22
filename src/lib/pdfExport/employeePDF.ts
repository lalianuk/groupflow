import jsPDF from 'jspdf'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { employeeStruct, currencyTypes } from '@/lib/interface'
import { currencyFormatter } from '@/lib/utils'

const formatter = currencyFormatter(currencyTypes.AED)

export async function generateEmployeePDF(employee: employeeStruct) {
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

    // Calculate months of service
    const joinDate = new Date(employee.join_date)
    const leaveDate = employee.leave_date ? new Date(employee.leave_date) : new Date()
    const monthsOfService = (leaveDate.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 30)

    // Header
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Employee Profile", margin, yPos)
    pdf.text(`${employee.first_name} ${employee.last_name}`, pageWidth - margin, yPos + 2, { align: 'right' })

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // Basic Information Section
    const basicInfoHeight = addSection(pdf, "Basic Information", [
        { label: "Full Name", value: `${employee.first_name} ${employee.last_name}` },
        { label: "Position", value: employee.position },
        { label: "Department", value: employee.department || 'N/A' },
        { label: "Employer", value: employee.company.name || 'N/A' },
        { label: "Months of Service", value: `${monthsOfService.toFixed(1)} months` }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(basicInfoHeight)
    yPos += basicInfoHeight + 10

    // Employment Details Section
    const employmentHeight = addSection(pdf, "Employment Details", [
        { label: "Monthly Salary", value: formatter.format(employee.monthly_salary) },
        { label: "Annual Salary", value: formatter.format(employee.monthly_salary * 12) },
        { label: "Total Earned (Est.)", value: formatter.format(employee.monthly_salary * monthsOfService) },
        { label: "Join Date", value: joinDate.toISOString().split('T')[0] },
        { label: "Leave Date", value: employee.leave_date ? new Date(employee.leave_date).toISOString().split('T')[0] : 'N/A' }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(employmentHeight)
    yPos += employmentHeight + 10

    // Contact Information Section
    const contactHeight = addSection(pdf, "Contact Information", [
        { label: "Email", value: employee.email || 'N/A' },
        { label: "Phone", value: employee.phone || 'N/A' },
        { label: "Address", value: employee.address || 'N/A' }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(contactHeight)
    yPos += contactHeight + 10

    // Banking Information Section
    const bankHeight = addSection(pdf, "Banking Information", [
        { label: "Bank Name", value: employee.bank_name || 'N/A' },
        { label: "IBAN", value: employee.bank_iban || 'N/A' }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(bankHeight)
    yPos += bankHeight + 10

    // Additional Notes Section (if available)
    if (employee.notes) {
        const notesHeight = addSection(pdf, "Additional Notes", [
            { label: "", value: employee.notes }
        ], yPos, margin, pageWidth)

        yPos = checkPageOverflow(notesHeight)
        yPos += notesHeight + 10
    }

    // Add footer to all pages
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

    // Open PDF in new window instead of downloading
    const blobUrl = pdf.output('bloburl')
    window.open(blobUrl, '_blank')
}

export async function generateEmployeeListPDF(employees: employeeStruct[]) {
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

    // Header
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Employee List", margin, yPos)

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    const activeEmployees = employees.filter(emp => emp.is_active).length
    const totalSalaries = employees
        .filter(emp => emp.is_active)
        .reduce((sum, emp) => sum + emp.monthly_salary, 0)

    const summaryHeight = addSection(pdf, "Summary", [
        { label: "Total Employees", value: employees.length.toString() },
        { label: "Active Employees", value: activeEmployees.toString() },
        { label: "Total Monthly Salaries", value: formatter.format(totalSalaries) },
        { label: "Total Annual Salaries", value: formatter.format(totalSalaries * 12) }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(summaryHeight)
    yPos += summaryHeight + 15

    const groupedEmployees = employees.reduce((groups, emp) => {
        const companyName = emp.company?.name || 'No Company Assigned'
        if (!groups[companyName]) {
            groups[companyName] = []
        }
        groups[companyName].push(emp)
        return groups
    }, {} as Record<string, typeof employees>)

    const sortedCompanyNames = Object.keys(groupedEmployees).sort((a, b) => {
        if (a === 'No Company Assigned') return 1
        if (b === 'No Company Assigned') return -1
        return a.localeCompare(b)
    })

    for (const companyName of sortedCompanyNames) {
        const companyEmployees = groupedEmployees[companyName]

        yPos = checkPageOverflow(15)
        pdf.setFont("helvetica", "bold")
        pdf.setFontSize(12)
        pdf.text(`${companyName} (${companyEmployees.length} employees)`, margin, yPos)
        yPos += 5

        pdf.setLineWidth(0.3)
        pdf.line(margin, yPos, pageWidth - margin, yPos)
        yPos += 8

        const tableData = companyEmployees.map(emp => {
            const joinDate = new Date(emp.join_date)
            const leaveDate = emp.leave_date ? new Date(emp.leave_date) : new Date()
            const monthsOfService = (leaveDate.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 30)

            return {
                'Name': `${emp.first_name} ${emp.last_name}`,
                'Position': emp.position,
                'Salary (AED)': formatter.format(emp.monthly_salary).replace('AED', ''),
                'Service': `${monthsOfService.toFixed(1)} Months`
            }
        })

        const companyTotalSalaries = companyEmployees
            .filter(emp => emp.is_active)
            .reduce((sum, emp) => sum + emp.monthly_salary, 0)

        const tableHeight = addTable(
            pdf,
            tableData,
            yPos,
            margin,
            pageWidth,
            [0.35, 0.25, 0.25, 0.15],
            ['Name', 'Position', 'Salary (AED)', 'Service'],
            `Total Employees: ${companyEmployees.length} | Total Monthly Salaries: ${formatter.format(companyTotalSalaries)}`,
            ['left', 'left', 'right', 'center']
        )

        yPos += tableHeight + 15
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