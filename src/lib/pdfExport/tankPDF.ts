import jsPDF from 'jspdf'
import { tankStruct, currencyTypes } from '@/lib/interface'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter } from '@/lib/utils'
import { dataStore } from '@/redux/dataSlice'
import store from '@/redux/store'
import {
    getContactList, getCompanyList, getOperationList
} from '@/lib/IO'

const formatter = currencyFormatter(currencyTypes.AED)

function formatTankStatus(status: string): string {
    switch (status.toLowerCase()) {
        case 'loading': return 'Loading in Progress'
        case 'discharging': return 'Discharging in Progress'
        case 'filled': return 'Fully Loaded'
        case 'empty': return 'Empty'
        case 'partial': return 'Partially Loaded'
        case 'inactive': return 'Out of Service'
        default: return status
    }
}

export async function generateTankPDF(tank: tankStruct) {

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
    const operations = store.getState().data.operations
    if (!operations.didFetch) {
        const p = await getOperationList()
        store.dispatch(dataStore.setOperations(p))
    }

    const terminal = contacts.data.find(c => c.id === tank.contact_id)
    const company = companies.data.find(c => c.id === tank.company_id)
    const relevantOps = operations.data
        .filter(op => op.source_tank_id === tank.id || op.destination_tank_id === tank.id)
    const pastOps = relevantOps.filter(op => op.is_historical)
    const futureOps = relevantOps.filter(op => !op.is_historical)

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

    // Updated Header
    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Tank Report", margin, yPos)
    pdf.text(tank.number, pageWidth - margin, yPos+2, { align: 'right' })

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    // Tank Information Section
    const tankInfoHeight = addSection(pdf, "Tank Information", [
        { label: "Capacity", value: `${tank.capacity_total.toLocaleString()} CBM` },
        { label: "Operational Capacity", value: `${tank.capacity_service.toLocaleString()} CBM` },
        { label: "Type", value: tank.type.charAt(0).toUpperCase() + tank.type.slice(1) },
        { label: "Location", value: tank.location },
        { label: "Terminal", value: terminal?.name || "-" },
        { label: "Company", value: company?.name || "-" },
        { label: "Status", value: formatTankStatus(tank.status) }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(tankInfoHeight)
    yPos += tankInfoHeight + 10

    // Financial Information Section
    const daysUntilContractEnd = Math.ceil(
        (new Date(tank.contract_end).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    )

    const financialInfoHeight = addSection(pdf, "Financial Information", [
        { label: "Cost per CBM", value: formatter.format(tank.cost_per_cbm) },
        { label: "Contract Value", value: formatter.format(tank.cost_per_cbm * tank.capacity_total) },
        { label: "Contract Start", value: new Date(tank.contract_start).toISOString().split('T')[0] },
        { label: "Contract End", value: `${new Date(tank.contract_end).toISOString().split('T')[0]} (${daysUntilContractEnd} days left)` }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(financialInfoHeight)
    yPos += financialInfoHeight + 10

    // Current Cargo Section
    const cargoInfoHeight = addSection(pdf, "Current Cargo", [
        { label: "Cargo Type", value: tank.current_cargo || "Empty" },
        { label: "Current Volume", value: `${tank.current_volume.toLocaleString()} CBM` },
        { label: "CBM/MT Ratio", value: tank.current_cbm_mt ? tank.current_cbm_mt.toLocaleString() : "-" }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(cargoInfoHeight)
    yPos += cargoInfoHeight + 10

    // Scheduled Operations Table
    if (futureOps.length > 0) {
        const relevantSchedule = futureOps
            .filter(op => new Date(op.end) > new Date())
            .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())

        addSection(pdf, "Scheduled Operations", [], yPos, margin, pageWidth)
        yPos += 5

        const scheduleData = relevantSchedule.map(op => ({
            'Date': new Date(op.start).toISOString().split('T')[0],
            'Operation': op.operation.toUpperCase(),
            'Cargo': op.cargo,
            'Volume (MT)': op.discharge_mt.toLocaleString()
        }))

        yPos = checkPageOverflow(10 + (scheduleData.length * 6) + 12)
        const scheduleHeight = addTable(
            pdf,
            scheduleData,
            yPos,
            margin,
            pageWidth,
            [0.25, 0.25, 0.25, 0.25],
            ['Date', 'Operation', 'Cargo', 'Volume (MT)']
        )

        yPos += scheduleHeight + 10
    }

    // Operation History Table
    if (pastOps.length > 0) {
        const sortedHistory = [...pastOps]
            .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime())

        addSection(pdf, "Operation History", [], yPos, margin, pageWidth)
        yPos += 5

        const historyData = sortedHistory.map(op => ({
            'Date': new Date(op.start).toISOString().split('T')[0],
            'Operation': op.operation.toUpperCase(),
            'Cargo': op.cargo,
            'Volume (MT)': op.discharge_mt.toLocaleString()
        }))

        yPos = checkPageOverflow(10 + (historyData.length * 6) + 12)
        const historyHeight = addTable(
            pdf,
            historyData,
            yPos,
            margin,
            pageWidth,
            [0.25, 0.25, 0.25, 0.25],
            ['Date', 'Operation', 'Cargo', 'Volume (MT)']
        )

        yPos += historyHeight + 10
    }

    // Notes Section (if exists)
    if (tank.notes) {
        const notesHeight = addSection(pdf, "Notes", [
            { label: "", value: tank.notes }
        ], yPos, margin, pageWidth)

        yPos = checkPageOverflow(notesHeight)
        yPos += notesHeight + 10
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