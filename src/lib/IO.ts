import { notifications } from '@mantine/notifications'
import {
    Company, Contact, Employee, Invoice, Ledger, LedgerMetadata, Payment,
    Project, Statement, StatementMetadata, Tank, TankOperation, ChartOfAccounts
} from '@prisma/client'
import {
    bankAccountStruct, ledgerStruct, invoiceStruct, companyStruct,
    projectStruct, tankStruct, tankOperationStruct, paymentStruct,
    contactStruct, employeeStruct, payrollStruct, AccountType, plDataStruct,
    balanceSheetDataStruct
} from './interface'
import default_chart from './default_chart.json'

const MAX_DOCUMENT_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED_DOCUMENT_UPLOAD_MIME_TYPE = 'application/pdf'

function notify({error, success}: {error: any, success: string}) {
    if (error) {
        notifications.show({
            title: 'Error',
            message: error.message || 'Failed to add item',
            color: 'red'
        })
    } else if (success) {
        notifications.show({
            title: 'Success',
            message: success,
            color: 'green'
        })
    }
}

async function uploadFile(type: 'company' | 'invoice', id: string, file: File) {
    if (file.type !== ALLOWED_DOCUMENT_UPLOAD_MIME_TYPE) {
        notify({
            error: new Error('Only PDF uploads are supported.'),
            success: ''
        })
        return
    }

    if (file.size > MAX_DOCUMENT_UPLOAD_BYTES) {
        notify({
            error: new Error('Files must be 5 MB or smaller.'),
            success: ''
        })
        return
    }

    const fileBuffer = await file.arrayBuffer()
    const base64File = Buffer.from(fileBuffer).toString('base64')

    const response = await fetch('/api/file', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            type,
            id,
            file: base64File,
            filename: file.name,
            contentType: file.type
        })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(
            errorData.message || `Failed to upload file: ${response.statusText}`
        )
        notify({ error, success: '' })
        return
    }

    notify({ error: null, success: 'File uploaded successfully' })
}
export async function downloadFile(type: 'company' | 'invoice', id: string): Promise<string | null> {
    try {
        const response = await fetch(`/api/file?type=${type}&id=${id}`, {
            method: 'GET',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'}
        })

        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.message || `Failed to download file: ${response.statusText}`)
            notify({ error, success: '' })
            return null
        }

        const data = await response.json()
        const base64Data = data.file
        const binaryString = atob(base64Data)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i)
        }

        const blob = new Blob([bytes], { type: 'application/pdf' })
        const blobUrl = URL.createObjectURL(blob)

        return blobUrl
    } catch (error) {
        console.error('Error downloading file:', error)
        notify({ error: error as Error, success: '' })
        return null
    }
}

// ============================================================================ AUTH

export async function login(creds: { email: string, password: string }) {
    try {
        const response = await fetch(`/api/auth/login`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(creds),
        })
        const data = await response.json()
        if (!response.ok) {
            return {
                success: false,
                error: data.message || 'Login failed',
                message: data.message || 'Login failed'
            }
        }
        return {
            success: true,
            user: data.user,
            message: data.message || 'Login successful'
        }
    } catch (error) {
        return {
            success: false,
            error: 'Network error. Please check your connection and try again.',
            message: 'Network error. Please check your connection and try again.'
        }
    }
}
export async function logout() {
    try {
        const response = await fetch(`/api/auth/logout`, {
            method: 'POST',
            credentials: 'include',
        })

        const data = await response.json()
        if (!response.ok) {
            return {
                success: false,
                error: data.message || 'Logout failed',
                message: data.message || 'Logout failed'
            }
        }
        return {
            success: true,
            message: 'Logout successful'
        }
    } catch (error) {
        return {
            success: false,
            error: 'Network error during logout',
            message: 'Network error during logout'
        }
    }
}
export async function refreshToken() {
    try {
        const response = await fetch(`/api/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
        })
        if (!response.ok) {
            return null
        }
        const data = await response.json()
        return data.user || null
    } catch (error) {
        return null
    }
}
export async function ensureAuthenticated() {
    let user
    try {
        const response = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include',
        })
        if (response.ok) {
            const data = await response.json()
            user = data.user || null
        }
    } catch (error) {}
    if (!user) {
        user = await refreshToken()
    }
    return user || null
}

// ============================================================================ COMPANIES

export async function getCompanyList(): Promise<companyStruct[]> {
    const response = await fetch('/api/company', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json() as companyStruct[]
    data.forEach(company => {
        company.license_expiry = new Date(company.license_expiry).getTime()
        company.license_issue = new Date(company.license_issue).getTime()
    })
    return data || []
}
export async function insertCompany(company: Company, licenseFile: File | null) {

    const { file, has_file, id, ...rest } = company
    const response = await fetch('/api/company', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to add company: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Company added successfully' })

    if (licenseFile) await uploadFile('company', result.id, licenseFile)

    return { success: true, data: result }
}
export async function updateCompany(company: Company, licenseFile: File | null) {

    const { file, has_file, ...rest } = company
    const response = await fetch('/api/company', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update company: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Company updated successfully' })

    if (licenseFile) await uploadFile('company', company.id, licenseFile)

    return { success: true, data: result }
}

// ============================================================================ ACCOUNTS

export async function getAccountList(
    type: AccountType
): Promise<StatementMetadata[] | LedgerMetadata[]> {

    const response = await fetch(`/api/account?type=${type}`, {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json()
    return data || []

}
export async function getFullAccountList(
    type: AccountType
): Promise<StatementMetadata[] | LedgerMetadata[]> {

    const response = await fetch(`/api/account?type=${type}&admin=true`, {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json()
    return data || []
}

export async function getFullProjectCompanies(): Promise<{ id: string, display_name: string }[]> {
    const response = await fetch('/api/project-companies', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json()
    return data || []
}
export async function createAccount(
    type: AccountType,
    data: StatementMetadata | LedgerMetadata
) {
    const response = await fetch('/api/account', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ type, data })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to create account: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: `${type} account created successfully` })
    return { success: true, data: result }
}
export async function editAccount(
    type: AccountType,
    data: StatementMetadata | LedgerMetadata
) {
    const response = await fetch('/api/account', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ type, data })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to edit account: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: `${type} account updated successfully` })
    return { success: true, data: result }
}

// ============================================================================ TRANSACTIONS

export async function getTransactionList(
    type: AccountType, account: string
) {

    let allData: bankAccountStruct[] | ledgerStruct[] = []
    let from = 0
    const batchSize = 500
    let hasMore = true

    while (hasMore) {
        const params = new URLSearchParams({
            account, type,
            from: from.toString(),
            batchSize: batchSize.toString()
        })

        const response = await fetch(`/api/transaction?${params}`, {
            method: 'GET',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'}
        })
        if (!response.ok) return []

        const data = await response.json()
        const currentBatch = data as bankAccountStruct[] | ledgerStruct[]
        allData = [...allData, ...currentBatch]
        from += batchSize

        if (currentBatch.length < batchSize) {
            hasMore = false
        }
    }

    const dateMap = new Map<number, number>()
    allData = allData.map(row => {
        const timestamp = new Date(row.date).getTime()
        let adjustedTimestamp = timestamp

        if (dateMap.has(timestamp)) {
            adjustedTimestamp = timestamp + dateMap.get(timestamp)! + 1
            dateMap.set(timestamp, dateMap.get(timestamp)! + 1)
        } else {
            dateMap.set(timestamp, 0)
        }
        return {...row, date:adjustedTimestamp}
    })
    return allData || []
}
export async function insertTransaction(
    type: AccountType,
    transaction: Statement | Ledger | (Statement | Ledger)[],
    account: string
) {
    const transactions = Array.isArray(transaction)
        ? transaction.map(({ id, ...rest }) => rest)
        : [transaction].map(({ id, ...rest }) => rest)

    const batchSize = 500
    const results = []
    let totalProcessed = 0

    for (let i = 0; i < transactions.length; i += batchSize) {
        const batch = transactions.slice(i, i + batchSize)

        try {
            const response = await fetch('/api/transaction', {
                method: 'POST',
                credentials: 'include',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ type, transactions: batch, account })
            })

            if (!response.ok) {
                const errorData = await response.json()
                const error = new Error(errorData.message || `Failed to insert batch: ${response.statusText}`)
                notify({ error, success: '' })
                return { success: false, error: error.message, processedCount: totalProcessed }
            }

            const result = await response.json()
            results.push(result)
            totalProcessed += batch.length

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
            notify({ error: new Error(errorMessage), success: '' })
            return { success: false, error: errorMessage, processedCount: totalProcessed }
        }
    }

    notify({ error: null, success: `${totalProcessed} transaction(s) added successfully` })
    return { success: true, data: results, processedCount: totalProcessed }
}
export async function updateTransaction(
    type: AccountType,
    transaction: Statement | Ledger,
    account: string,
) {
    const response = await fetch('/api/transaction', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ type, transaction, account })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update transaction: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'Transaction updated successfully' })
    return { success: true, data: result }
}
export async function deleteTransaction(
    type: AccountType,
    account: string,
    id: string,
) {
    const response = await fetch('/api/transaction', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ type, id, account })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete transaction: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'Transaction deleted successfully' })
    return { success: true, data: result }
}

// ============================================================================ CONTACTS

export async function getContactList() {

    const response = await fetch('/api/contact', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const contacts = await response.json() as contactStruct[]
    return contacts || []
}
export async function insertContact(
    contact: Contact
) {
    const { id, ...rest } = contact
    const response = await fetch('/api/contact', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert contact: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Contact added successfully' })
    return { success: true, data: result }
}
export async function updateContact(
    contact: Contact
) {
    const response = await fetch('/api/contact', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(contact)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update contact: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Contact updated successfully' })
    return { success: true, data: result }
}
export async function deleteContact(id: string) {
    const response = await fetch('/api/contact', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete contact: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Contact deleted successfully' })
    return { success: true, data: result }
}

// ============================================================================ INVOICES

export async function getInvoiceList(type: 'sale' | 'purchase') {
    let allData: invoiceStruct[] = []
    let from = 0
    const batchSize = 500
    let hasMore = true

    while (hasMore) {
        const response = await fetch(`/api/invoice?type=${type}&from=${from}&batchSize=${batchSize}`, {
            method: 'GET',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'}
        })

        if (!response.ok) break

        const data = await response.json() as invoiceStruct[]

        if (data) {
            allData = [...allData, ...data]
            from += batchSize
            if (data.length < batchSize) {
                hasMore = false
            }
        } else {
            hasMore = false
        }
    }

    return allData
}
export async function insertInvoice(invoice: Invoice, invoiceFile: File | null) {
    const {id, file, has_file, ...rest} = invoice
    const response = await fetch('/api/invoice', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert invoice: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    if (invoiceFile) uploadFile('invoice', result.id, invoiceFile)
    notify({ error: null, success: 'Invoice added successfully' })
    return { success: true, data: result }
}
export async function updateInvoice(invoice: Invoice, invoiceFile: File | null) {

    const {file, has_file, ...rest} = invoice
    const response = await fetch('/api/invoice', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update invoice: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    if (invoiceFile) uploadFile('invoice', invoice.id!, invoiceFile)
    notify({ error: null, success: 'Invoice updated successfully' })
    return { success: true, data: result }
}
export async function deleteInvoice(type: 'sale' | 'purchase', id: string) {
    const response = await fetch('/api/invoice', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id, type })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || errorData.message || `Failed to delete invoice: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Invoice deleted successfully' })
    return { success: true, data: result }
}

// ============================================================================ PAYMENTS

export async function getPaymentList() {
    const response = await fetch('/api/payment', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []


    const data = await response.json() as paymentStruct[]
    return data
}
export async function insertPayment(
    payment: Payment,
    payments: {[invoice_id: string]: number}
) {
    const {id, ...rest} = payment
    const response = await fetch('/api/payment', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ payment: rest, breakdown: payments })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert payment: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Payment added successfully' })
    return { success: true, data: result }
}
export async function updatePayment(
    payment: Payment,
    payments: {[invoice_id: string]: number}
) {
    await deletePayment(payment.id!)
    return await insertPayment(payment, payments)
}
export async function deletePayment(id: string) {
    const response = await fetch('/api/payment', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete payment: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Payment deleted successfully' })
    return { success: true, data: result }
}
export async function editPayment(payment: { id: string; assignments: Record<string, number> }) {
  const response = await fetch('/api/payment', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payment }),
  })
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || `Failed to edit payment: ${response.statusText}`)
  }
  return response.json()
}

// ============================================================================ PROJECTS

export async function getProjectList(): Promise<projectStruct[]> {
    const response = await fetch('/api/project', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []


    const data = await response.json()
    return data.map((project: any) => ({
        ...project,
        start: new Date(project.start).getTime(),
        end: new Date(project.end).getTime(),
        tanks: project.tanks as string[],
        vessels: project.vessels as string[],
        type: project.type as 'Purchase' | 'Sale' | 'Sale & Purchase',
        company: project.company.id,
        company_name: project.company.name
    }))
}
export async function insertProject(project: Project) {

    const {id, ...rest} = project
    const response = await fetch('/api/project', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert project: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Project added successfully' })
    return { success: true, data: result }
}
export async function updateProject(project: Project) {

    const response = await fetch('/api/project', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(project)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update project: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'Project updated successfully' })
    return { success: true, data: result }
}
export async function deleteProject(id: string) {

    const response = await fetch('/api/project', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete project: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'Project deleted successfully' })
    return { success: true, data: result }
}

// ============================================================================ TANKS

export async function getTankList(): Promise<tankStruct[]> {
    const response = await fetch('/api/tank', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json() as Tank[]
    return data.map(tank => ({
        ...tank,
        contract_start: new Date(tank.contract_start).getTime(),
        contract_end: new Date(tank.contract_end).getTime()
    }))
}
export async function insertTank(tank: Tank) {

    const {id, ...rest} = tank
    const response = await fetch('/api/tank', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert tank: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Tank added successfully' })
    return { success: true, data: result }
}
export async function updateTank(tank: Tank) {

    const response = await fetch('/api/tank', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(tank)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update tank: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Tank updated successfully' })
    return { success: true, data: result }
}
export async function deleteTank(id: string) {

    const response = await fetch('/api/tank', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete tank: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Tank deleted successfully' })
    return { success: true, data: result }
}

// ============================================================================ TANK OPERATIONS

export async function getOperationList(): Promise<tankOperationStruct[]> {
    const response = await fetch('/api/operation', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []


    const data = await response.json()
    return data.map((operation: TankOperation) => ({
        ...operation,
        start: new Date(operation.start).getTime(),
        end: new Date(operation.end).getTime()
    }))
}

export async function insertOperation(operation: TankOperation) {

    const { id, created_at, updated_at, ...rest } = operation
    const response = await fetch('/api/operation', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to insert operation: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Operation added successfully' })
    return { success: true, data: result }
}

export async function updateOperation(operation: TankOperation) {

    const { created_at, updated_at, ...rest } = operation
    const response = await fetch('/api/operation', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update operation: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    const result = await response.json()
    notify({ error: null, success: 'Operation updated successfully' })
    return { success: true, data: result }
}

// ============================================================================ ADMIN

export async function getUserList() {
    const response = await fetch('/api/user', {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    })

    if (!response.ok) {
        const error = new Error(`Error fetching users: ${response.statusText}`)
        notify({ error, success: '' })
        return []
    }

    const data = await response.json()
    return data.users || []
}

export async function insertUser(user: {
    email: string
    display_name: string
    password: string
    is_admin: boolean
    access_level: any
}) {
    const response = await fetch('/api/user', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(user)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to create user: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'User created successfully' })
    return { success: true, data: result.user }
}

export async function updateUser(user: {
    id: string
    display_name?: string
    is_admin?: boolean
    access_level?: any
}) {
    const response = await fetch('/api/user', {
        method: 'PUT',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(user)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to update user: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    const result = await response.json()
    notify({ error: null, success: 'User updated successfully' })
    return { success: true, data: result.user }
}

export async function changeUserPassword(userId: string, password: string) {
    const response = await fetch('/api/user', {
        method: 'PUT',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            type: 'password',
            id: userId,
            password
        })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to change password: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    notify({ error: null, success: 'Password changed successfully' })
    return { success: true }
}

export async function deleteUser(userId: string) {
    const response = await fetch('/api/user', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id: userId })
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.message || `Failed to delete user: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    notify({ error: null, success: 'User deleted successfully' })
    return { success: true }
}

// ============================================================================ EMPLOYEES

export async function getEmployeeList(): Promise<employeeStruct[]> {
    const response = await fetch('/api/employee', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json()
    if (!data) return []
    return data.map((employee: Employee) => ({
        ...employee,
        join_date: new Date(employee.join_date).getTime(),
        leave_date: employee.leave_date ? new Date(employee.leave_date).getTime() : null
    }))
}

export async function insertEmployee(employee: Employee) {

    const {id, ...rest} = employee
    const response = await fetch('/api/employee', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to create employee: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    notify({ error: null, success: 'Employee created successfully' })
    return { success: true }
}

export async function updateEmployee(employee: Employee) {
    const response = await fetch('/api/employee', {
        method: 'PATCH',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(employee)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to update employee: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    notify({ error: null, success: 'Employee updated successfully' })
    return { success: true }
}

export async function deleteEmployee(id: string) {
    const response = await fetch('/api/employee', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to delete employee: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    notify({ error: null, success: 'Employee deleted successfully' })
    return { success: true }
}

// ============================================================================ PAYROLL

export async function getPayrollList(): Promise<payrollStruct[]> {
    const response = await fetch('/api/payroll', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json()
    if (!data) return []
    return data.map((payroll: payrollStruct) => {
        const startMonth = new Date(payroll.period_start).toLocaleString('default', { month: 'long' })
        const startYear = new Date(payroll.period_start).getFullYear()
        const periodDescription = `${startMonth} ${startYear}`
        return {
            ...payroll,
            period_start: new Date(payroll.period_start).getTime(),
            period_end: new Date(payroll.period_end).getTime(),
            payment_date: new Date(payroll.payment_date).getTime(),
            period_description: periodDescription,
        }
    })
}

export async function insertPayroll(payroll: payrollStruct) {

    const { id, period_description, ...rest } = payroll
    const response = await fetch('/api/payroll', {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(rest)
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to create payroll: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }

    notify({ error: null, success: 'Payroll processed successfully' })
    return { success: true }
}

export async function updatePayroll(payroll: payrollStruct) {
    await deletePayroll(payroll.id!)
    return await insertPayroll(payroll)
}

export async function deletePayroll(id: string) {
    const response = await fetch('/api/payroll', {
        method: 'DELETE',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id })
    })
    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to delete payroll: ${response.statusText}`)
        notify({ error, success: '' })
        return { success: false, error: error.message }
    }
    notify({ error: null, success: 'Payroll deleted successfully' })
    return { success: true }
}

// ============================================================================ CHART OF ACCOUNTS

export async function getChartOfAccountsList() {
    const response = await fetch('/api/chart', {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })
    if (!response.ok) return []

    const data = await response.json() as ChartOfAccounts[]
    return data || []
}

export async function insertChartAccount(account: ChartOfAccounts) {
    try {
        const { id, ...rest } = account
        const response = await fetch('/api/chart', {
            method: 'POST',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(rest)
        })

        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.error || `Failed to create account: ${response.statusText}`)
            notify({ error, success: '' })
            return null
        }

        const result = await response.json()
        notify({ error: null, success: 'Account created successfully' })
        return result
    } catch (error) {
        notify({ error: error as Error, success: '' })
        return null
    }
}

export async function updateChartAccount(account: ChartOfAccounts) {
    try {
        const response = await fetch('/api/chart', {
            method: 'PATCH',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(account)
        })

        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.error || `Failed to update account: ${response.statusText}`)
            notify({ error, success: '' })
            return null
        }

        const result = await response.json()
        notify({ error: null, success: 'Account updated successfully' })
        return result
    } catch (error) {
        notify({ error: error as Error, success: '' })
        return null
    }
}

export async function deleteChartAccount(id: string) {
    const account = default_chart.find(account => account.code === id)
    if (account) {
        notify({error: "Cannot delete default account", success: ""})
        return false
    }
    try {
        const response = await fetch('/api/chart', {
            method: 'DELETE',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ id })
        })

        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.error || `Failed to delete account: ${response.statusText}`)
            notify({ error, success: '' })
            return false
        }

        notify({ error: null, success: 'Account deleted successfully' })
        return true
    } catch (error) {
        notify({ error: error as Error, success: '' })
        return false
    }
}

// ============================================================================ RECONCILE

export async function reconcileItem(
    type: 'invoice' | 'statements' | 'ledgers',
    id: string[],
    chart_id?: string,
    payment_allocations?: {[invoice_id: string]: number}
) {
    try {
        const response = await fetch('/api/reconcile', {
            method: 'POST',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ type, id, chart_id, payment_allocations })
        })
        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.error || `Failed to reconcile item: ${response.statusText}`)
            notify({ error, success: '' })
            return false
        }
        notify({ error: null, success: 'Item reconciled successfully' })
        return true
    } catch (error) {
        notify({ error: error as Error, success: '' })
    }
}

export async function unreconcileItem(
    type: 'invoice' | 'statements' | 'ledgers',
    id: string[]
) {
    try {
        const response = await fetch('/api/reconcile', {
            method: 'DELETE',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ type, id })
        })
        if (!response.ok) {
            const errorData = await response.json()
            const error = new Error(errorData.error || `Failed to unreconcile item: ${response.statusText}`)
            notify({ error, success: '' })
            return false
        }
        notify({ error: null, success: 'Item unreconciled successfully' })
        return true
    } catch (error) {
        notify({ error: error as Error, success: '' })
    }
}

// ============================================================================ BALANCE SHEET

export async function getBalanceSheet(start: Date, end: Date): Promise<balanceSheetDataStruct | null> {
    const params = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString()
    })

    const response = await fetch(`/api/balance-sheet?${params}`, {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to fetch Balance Sheet data: ${response.statusText}`)
        notify({ error, success: '' })
        return null
    }

    const data = await response.json() as balanceSheetDataStruct
    return data
}

// ============================================================================ PROFIT & LOSS

export async function getProfitLoss(start: Date, end: Date): Promise<plDataStruct | null> {
    const params = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString()
    })

    const response = await fetch(`/api/profit-loss?${params}`, {
        method: 'GET',
        credentials: 'include',
        headers: {'Content-Type': 'application/json'}
    })

    if (!response.ok) {
        const errorData = await response.json()
        const error = new Error(errorData.error || `Failed to fetch P&L data: ${response.statusText}`)
        notify({ error, success: '' })
        return null
    }

    const data = await response.json() as plDataStruct
    return data
}
