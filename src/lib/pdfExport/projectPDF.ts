import jsPDF from 'jspdf'
import { projectStruct, currencyTypes } from '@/lib/interface'
import { addSection, addTable, getPdfFooterGeneratedText, getPdfSystemLabel } from './shared'
import { currencyFormatter } from '@/lib/utils'
import { dataStore } from '@/redux/dataSlice'
import store from '@/redux/store'
import {
    getCompanyList, getContactList, getInvoiceList, getPaymentList, getProjectList, getTankList
} from '@/lib/IO'

const AEDformatter = currencyFormatter(currencyTypes.AED)

export async function generateProjectPDF(project: projectStruct) {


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
    const projects = store.getState().data.projects
    if (!projects.didFetch) {
        const p = await getProjectList()
        store.dispatch(dataStore.setProjects(p))
    }
    const tanks = store.getState().data.tanks
    if (!tanks.didFetch) {
        const p = await getTankList()
        store.dispatch(dataStore.setTanks(p))
    }
    const payments = store.getState().data.payments
    if (!payments.didFetch) {
        const c = await getPaymentList()
        store.dispatch(dataStore.setPayments(c))
    }

    const projectInvoices = [...sales.data, ...purchases.data]
        .filter(inv => Object.keys(inv.project_allocations).includes(project.id))

    const linkedProjectsData = project.linked_projects?.map(id => {
        const linkedProject = projects.data.find(p => p.id === id)
        const linkedInvoices = [...sales.data, ...purchases.data]
            .filter(inv => Object.keys(inv.project_allocations).includes(id))
        return linkedProject ? { project: linkedProject, invoices: linkedInvoices } : null
    }).filter((data): data is NonNullable<typeof data> => data !== null) || []

    const financials = {
        totalSales: projectInvoices
            .filter(inv => inv.type === 'sale')
            .reduce((sum, inv) => sum + inv.project_allocations[project.id], 0),
        totalPurchases: projectInvoices
            .filter(inv => inv.type === 'purchase')
            .reduce((sum, inv) => sum + inv.project_allocations[project.id], 0),
        paidSales: projectInvoices
            .filter(inv => inv.type === 'sale')
            .reduce((sum, inv) => {
                const allocation = inv.project_allocations[project.id]
                const totalAmount = inv.amount
                const paidRatio = inv.paid / totalAmount
                return sum + (allocation * paidRatio)
            }, 0),
        paidPurchases: projectInvoices
            .filter(inv => inv.type === 'purchase')
            .reduce((sum, inv) => {
                const allocation = inv.project_allocations[project.id]
                const totalAmount = inv.amount
                const paidRatio = inv.paid / totalAmount
                return sum + (allocation * paidRatio)
            }, 0),
    }

    const netProfit = financials.totalSales - financials.totalPurchases

    const linkedFinancials = {
        totalSales: linkedProjectsData.reduce((sum, { invoices, project: linkedProject }) =>
            sum + invoices.filter(inv => inv.type === 'sale')
                .reduce((invSum, inv) => invSum + inv.project_allocations[linkedProject.id!], 0), 0),
        totalPurchases: linkedProjectsData.reduce((sum, { invoices, project: linkedProject }) =>
            sum + invoices.filter(inv => inv.type === 'purchase')
                .reduce((invSum, inv) => invSum + inv.project_allocations[linkedProject.id!], 0), 0)
    }

    const operationalProfit = (financials.totalSales + linkedFinancials.totalSales) -
        (financials.totalPurchases + linkedFinancials.totalPurchases)

    const projectDuration = {
        months: (
            (new Date(project.end).getFullYear() - new Date(project.start).getFullYear()) * 12 +
            (new Date(project.end).getMonth() - new Date(project.start).getMonth()) +
            (new Date(project.end).getDate() > new Date(project.start).getDate() ? 1 : 0)
        ),
        days: Math.ceil(
            (new Date(project.end).getTime() - new Date(project.start).getTime()) / (1000 * 60 * 60 * 24)
        )
    }

    const tankStorageCosts = project.tanks ? project.tanks.reduce((total, tankId) => {
        const tank = tanks.data.find(t => t.id === tankId)
        if (!tank) return total

        const monthlyRate = tank.cost_per_cbm * tank.capacity_service
        return total + (monthlyRate * projectDuration.months)
    }, 0) : 0

    const operationalProfitAfterStorage = operationalProfit - tankStorageCosts

    const uniqueContactIds = [...new Set(projectInvoices.map(inv => inv.contact_id))]
    const contactsWithTotals = uniqueContactIds
        .map(id => {
            const contact = contacts.data.find(c => c.id === id)
            if (!contact) return null

            const contactInvoices = projectInvoices.filter(inv => inv.contact_id === contact.id)
            const totalBusiness = contactInvoices.reduce((sum, inv) =>
                sum + inv.project_allocations[project.id], 0)
            const paid = contactInvoices.reduce((sum, inv) => {
                const allocation = inv.project_allocations[project.id]
                const totalAmount = inv.amount
                const paidRatio = inv.paid / totalAmount
                return sum + (allocation * paidRatio)
            }, 0)
            const outstanding = totalBusiness - paid

            return { ...contact, totalBusiness, outstanding }
        })
        .filter((c): c is NonNullable<typeof c> => c !== null)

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

    pdf.setFont("helvetica", "bold")
    pdf.setFontSize(14)
    pdf.text("Project Report", margin, yPos)
    pdf.text(project.number, pageWidth - margin, yPos+2, { align: 'right' })

    yPos += 5
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.text(getPdfSystemLabel(), margin, yPos)

    yPos += 3
    pdf.setLineWidth(0.5)
    pdf.line(margin, yPos, pageWidth - margin, yPos)

    yPos += 10

    const projectInfoHeight = addSection(pdf, "Project Information", [
        { label: "Project Name", value: project.name },
        { label: "Project Number", value: project.number },
        { label: "Type", value: project.type },
        { label: "Status", value: project.status },
        { label: "Start Date", value: new Date(project.start).toISOString().split('T')[0] },
        { label: "End Date", value: new Date(project.end).toISOString().split('T')[0] },
        { label: "Duration", value: `${projectDuration.months} months (${projectDuration.days} days)` },
        { label: "Notes", value: project.notes || "-" }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(projectInfoHeight)
    yPos += projectInfoHeight + 10

    const financialSummaryHeight = addSection(pdf, "Financial Summary", [
        { label: "Total Sales", value: AEDformatter.format(financials.totalSales) },
        { label: "Total Purchases", value: AEDformatter.format(financials.totalPurchases) },
        { label: "Net Profit (loss), Project", value: AEDformatter.format(netProfit) },
        { label: "Sales, Linked Projects", value: AEDformatter.format(linkedFinancials.totalSales) },
        { label: "Purchases, Linked Projects", value: AEDformatter.format(linkedFinancials.totalPurchases) },
        { label: "Net Profit (loss), Operation", value: AEDformatter.format(operationalProfit) },
        { label: "Storage Costs", value: AEDformatter.format(tankStorageCosts) },
        { label: "Net Profit (loss), After Storage", value: AEDformatter.format(operationalProfitAfterStorage) }
    ], yPos, margin, pageWidth)

    yPos = checkPageOverflow(financialSummaryHeight)
    yPos += financialSummaryHeight + 10

    if (contactsWithTotals.length > 0) {
        addSection(pdf, "Project Contacts", [], yPos, margin, pageWidth)
        yPos += 5

        const contactsTableData = contactsWithTotals.map(contact => ({
            'Name': contact.name,
            'Type': contact.type.charAt(0).toUpperCase() + contact.type.slice(1),
            'Total Business': AEDformatter.format(contact.totalBusiness),
            'Outstanding': AEDformatter.format(contact.outstanding)
        }))

        yPos = checkPageOverflow(10 + (contactsTableData.length * 0) + 12)
        const actualHeight = addTable(
            pdf,
            contactsTableData,
            yPos,
            margin,
            pageWidth,
            [0.3, 0.2, 0.25, 0.25],
            ['Name', 'Type', 'Total Business', 'Outstanding']
        )

        yPos += actualHeight + 10
    }

    if (linkedProjectsData.length > 0) {
        addSection(pdf, "Linked Projects", [], yPos, margin, pageWidth)
        yPos += 5

        const linkedProjectsTableData = linkedProjectsData.map(({ project: linkedProject, invoices }) => {
            const linkedFinancials = {
                totalSales: invoices.filter(inv => inv.type === 'sale')
                    .reduce((sum, inv) => sum + inv.amount, 0),
                totalPurchases: invoices.filter(inv => inv.type === 'purchase')
                    .reduce((sum, inv) => sum + inv.amount, 0)
            }
            const profit = linkedFinancials.totalSales - linkedFinancials.totalPurchases

            return {
                'Number': linkedProject.number,
                'Name': linkedProject.name,
                'Status': linkedProject.status,
                'Net Profit (loss)': AEDformatter.format(profit)
            }
        })

        yPos = checkPageOverflow(10 + (linkedProjectsTableData.length * 0) + 12)
        const actualHeight = addTable(
            pdf,
            linkedProjectsTableData,
            yPos,
            margin,
            pageWidth,
            [0.2, 0.3, 0.2, 0.3],
            ['Number', 'Name', 'Status', 'Net Profit (loss)']
        )

        yPos += actualHeight + 10
    }

    if (projectInvoices.length > 0) {
        addSection(pdf, "Project Invoices", [], yPos, margin, pageWidth)
        yPos += 5

        const invoicesData = projectInvoices
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .map(invoice => {
                const contact = contacts.data.find(c => c.id === invoice.contact_id)
                return {
                    'Number': invoice.number,
                    'Description': invoice.item,
                    'Date': new Date(invoice.date).toISOString().split('T')[0],
                    'Contact': contact?.name || '-',
                    'Amount': AEDformatter.format(invoice.project_allocations[project.id])
                }
            })

        yPos = checkPageOverflow(10 + (invoicesData.length * 0) + 12)
        const actualHeight = addTable(
            pdf,
            invoicesData,
            yPos,
            margin,
            pageWidth,
            [0.15, 0.2, 0.15, 0.3, 0.2],
            ['Date', 'Number', 'Contact', 'Description', 'Amount']
        )

        yPos += actualHeight + 10
    }

    if (project.tanks && project.tanks.length > 0) {
        addSection(pdf, "Project Tanks", [], yPos, margin, pageWidth)
        yPos += 5

        const tanksData = project.tanks
            .map(tankId => tanks.data.find(t => t.id === tankId))
            .filter((tank): tank is NonNullable<typeof tank> => tank !== null)
            .map(tank => ({
                'Number': tank.number,
                'Type': tank.type.charAt(0).toUpperCase() + tank.type.slice(1),
                'Status': tank.status,
                'Capacity (CBM)': tank.capacity_total.toLocaleString(),
                'Monthly Rate': AEDformatter.format(tank.cost_per_cbm * tank.capacity_service)
            }))

        yPos = checkPageOverflow(10 + (tanksData.length * 0) + 12)
        const actualHeight = addTable(
            pdf,
            tanksData,
            yPos,
            margin,
            pageWidth,
            [0.2, 0.2, 0.2, 0.2, 0.2],
            ['Number', 'Type', 'Status', 'Capacity (CBM)', 'Monthly Rate']
        )

        yPos += actualHeight + 10
    }

    if (projectInvoices.length > 0) {
        addSection(pdf, "Project Transaction History", [], yPos, margin, pageWidth)
        yPos += 5

        const transactions: {
            date: string
            description: string
            subtext?: string
            debit: number
            credit: number
        }[] = []

        projectInvoices.forEach(invoice => {
            const allocation = invoice.project_allocations[project.id]
            const isDebit = invoice.type === 'sale'

            transactions.push({
                date: new Date(invoice.date).toISOString().split('T')[0],
                description: invoice.number,
                debit: isDebit ? allocation : 0,
                credit: isDebit ? 0 : allocation
            })

            const relevantPayments = payments.data.filter(payment => invoice.id === payment.invoice_id)

            if (relevantPayments.length > 0) {
                relevantPayments.forEach(payment => {
                    const paymentAllocation = (payment.amount / invoice.amount) * allocation
                    transactions.push({
                        date: new Date(payment.date).toISOString().split('T')[0],
                        description: invoice.number,
                        subtext: `Payment (${payment.source})`,
                        debit: isDebit ? 0 : paymentAllocation,
                        credit: isDebit ? paymentAllocation : 0
                    })
                })
            }
        })

        // Sort transactions...
        transactions.sort((a, b) => {
            const dateCompare = new Date(a.date).getTime() - new Date(b.date).getTime()
            if (dateCompare === 0) {
                if (a.credit !== b.credit) return b.credit - a.credit
                return 0
            }
            return dateCompare
        })

        let runningBalance = 0
        const transactionData = transactions.map(transaction => {
            runningBalance += transaction.debit - transaction.credit
            return {
                'Date': transaction.date,
                'Description': transaction.description + (transaction.subtext ? `\n${transaction.subtext}` : ''),
                ' Debit (AED)': transaction.debit ? AEDformatter.format(transaction.debit).replace('AED', '') : '-',
                ' Credit (AED)': transaction.credit ? AEDformatter.format(transaction.credit).replace('AED', '') : '-',
                ' Balance (AED)': AEDformatter.format(runningBalance).replace('AED', '')
            }
        })

        transactionData.reverse()

        yPos = checkPageOverflow(10 + (transactionData.length * 0) + 12) // Increased row height
        const actualHeight = addTable(
            pdf,
            transactionData,
            yPos,
            margin,
            pageWidth,
            [0.15, 0.25, 0.2, 0.2, 0.2],
            ['Date', 'Description', ' Debit (AED)', ' Credit (AED)', ' Balance (AED)'],
            undefined,
            ['left', 'left', 'right', 'right', 'right']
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