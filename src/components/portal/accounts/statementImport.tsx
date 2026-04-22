import { useState } from 'react'
import { currencyFormatter } from '@/lib/utils'
import { downloadCSV } from '@/lib/pdfExport/bankCSV'
import { currencyTypes, ImportTransaction, AccountType } from '@/lib/interface'
import {
    Stack, Paper, Text, Button, Group, Textarea, Alert, Table, FileInput
} from '@mantine/core'
import {
    Upload, Download, AlertCircle, CheckCircle, FileText, Calculator
} from 'lucide-react'

interface Props {
    type: AccountType
    currency: currencyTypes
    currentBalance: number
    onImport: (transactions: ImportTransaction[]) => Promise<void>
    onClose: () => void
}

function TransactionImport({ type, currency, currentBalance, onImport, onClose}: Props) {

    const [csvText, setCsvText] = useState('')
    const [parsedTransactions, setParsedTransactions] = useState<ImportTransaction[]>([])
    const [isValidFormat, setIsValidFormat] = useState<boolean | null>(null)
    const [formatErrors, setFormatErrors] = useState<string[]>([])
    const [isImporting, setIsImporting] = useState(false)
    const [previewBalance, setPreviewBalance] = useState<number | null>(null)
    const [uploadedFile, setUploadedFile] = useState<File | null>(null)

    const downloadTemplate = () => {
        const templateData = [
            { Date: '2024-01-15', Description: 'Sample Income Transaction', Amount: '1000.00' },
            { Date: '2024-01-16', Description: 'Sample Expense Transaction', Amount: '-500.00' },
        ]
        downloadCSV(templateData, `template.csv`)
    }

    const parseCSVLine = (line: string): string[] => {
        const result: string[] = []
        let current = ''
        let inQuotes = false

        for (let i = 0; i < line.length; i++) {
            const char = line[i]
            const nextChar = line[i + 1]

            if (char === '"' && inQuotes && nextChar === '"') {
                current += '"'
                i++
            } else if (char === '"') {
                inQuotes = !inQuotes
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim())
                current = ''
            } else {
                current += char
            }
        }

        result.push(current.trim())
        return result
    }

    const parseCSV = (csvContent: string): ImportTransaction[] => {
        const lines = csvContent.trim().split('\n')
        const errors: string[] = []

        if (lines.length < 2) {
            setFormatErrors(['CSV must contain at least a header row and one data row'])
            setIsValidFormat(false)
            return []
        }

        const headers = parseCSVLine(lines[0]).map(h => h.replace(/"/g, ''))

        if (headers.length !== 3) {
            setFormatErrors([`Header must have exactly 3 columns, found ${headers.length}`])
            setIsValidFormat(false)
            return []
        }

        const requiredHeaders = ['date', 'description', 'amount']
        const headerMap: { [key: string]: number } = {}

        requiredHeaders.forEach(required => {
            const index = headers.findIndex(h =>
                h.toLowerCase().includes(required.toLowerCase())
            )
            if (index === -1) {
                errors.push(`Missing required column: ${required}`)
            } else {
                headerMap[required] = index
            }
        })

        if (errors.length > 0) {
            setFormatErrors(errors)
            setIsValidFormat(false)
            return []
        }

        const transactions: ImportTransaction[] = []

        for (let i = 1; i < lines.length; i++) {
            const rowErrors: string[] = []
            const cells = parseCSVLine(lines[i]).map(cell => cell.replace(/"/g, ''))

            if (cells.length !== 3) {
                rowErrors.push(`Row ${i + 1}: Must have exactly 3 columns, found ${cells.length}`)
            }

            let parsedDate: Date
            try {
                const dateStr = cells[headerMap.date]

                const dateRegex = /^\d{4}-\d{2}-\d{2}$/
                if (!dateRegex.test(dateStr)) {
                    rowErrors.push(`Invalid date format: ${dateStr} (expected YYYY-MM-DD)`)
                    parsedDate = new Date()
                } else {
                    parsedDate = new Date(dateStr)
                    if (isNaN(parsedDate.getTime())) {
                        rowErrors.push(`Invalid date: ${dateStr}`)
                    }
                }
            } catch {
                rowErrors.push(`Invalid date in row ${i + 1}`)
                parsedDate = new Date()
            }

            const description = cells[headerMap.description]
            if (!description || description.trim() === '') {
                rowErrors.push('Description cannot be empty')
            }

            let amount: number
            try {
                const amountStr = cells[headerMap.amount]
                const cleanedAmountStr = amountStr.replace(/[",]/g, '')
                amount = parseFloat(cleanedAmountStr)
                if (isNaN(amount)) {
                    rowErrors.push(`Invalid amount: ${amountStr}`)
                    amount = 0
                }
            } catch {
                rowErrors.push(`Invalid amount in row ${i + 1}`)
                amount = 0
            }

            transactions.push({
                date: parsedDate,
                description: description || '',
                amount: amount,
                isValid: rowErrors.length === 0,
                errors: rowErrors
            })
        }

        const invalidTransactions = transactions.filter(t => !t.isValid)
        if (invalidTransactions.length > 0) {
            const totalErrors = transactions.reduce((acc, t) => acc + t.errors.length, 0)
            setIsValidFormat(false)
            setFormatErrors([`Import failed: ${totalErrors} validation errors found`])
        } else {
            setIsValidFormat(true)
            setFormatErrors([])
        }

        return transactions
    }

    const preprocessCSVContent = (content: string): string => {
        const lines = content.trim().split('\n')
        if (lines.length === 0) return content
        const firstLine = lines[0]
        const hasCommas = firstLine.includes(',')
        const hasTabs = firstLine.includes('\t')
        if (hasTabs && !hasCommas) {
            return lines.map(line => {
                return line.split('\t').map(field => {
                    if (field.includes(',')) {
                        return `"${field.replace(/"/g, '""')}"`
                    }
                    return field
                }).join(',')
            }).join('\n')
        }

        return content
    }

    const handleFileUpload = (file: File | null) => {
        if (!file) {
            setUploadedFile(null)
            return
        }

        if (!file.name.toLowerCase().endsWith('.csv')) {
            setFormatErrors(['Please upload a CSV file'])
            setIsValidFormat(false)
            return
        }

        setUploadedFile(file)
        const reader = new FileReader()
        reader.onload = (e) => {
            const content = e.target?.result as string
            const processedContent = preprocessCSVContent(content)
            setCsvText(processedContent)
            const parsed = parseCSV(processedContent)
            setParsedTransactions(parsed)
            calculatePreviewBalance(parsed)
        }
        reader.readAsText(file)
    }

    const handleTextAreaChange = (value: string) => {
        const processedValue = preprocessCSVContent(value)
        setCsvText(processedValue)
        if (processedValue.trim()) {
            const parsed = parseCSV(processedValue)
            setParsedTransactions(parsed)
            calculatePreviewBalance(parsed)
        } else {
            setParsedTransactions([])
            setIsValidFormat(null)
            setFormatErrors([])
            setPreviewBalance(null)
        }
    }

    const calculatePreviewBalance = (transactions: ImportTransaction[]) => {
        if (transactions.length === 0) {
            setPreviewBalance(null)
            return
        }
        if (transactions.every(t => t.isValid)) {
            const totalChange = transactions.reduce((sum, t) => sum + t.amount, 0)
            setPreviewBalance(currentBalance + totalChange)
        } else {
            setPreviewBalance(null)
        }
    }

    const handleImport = async () => {
        if (!isValidFormat || parsedTransactions.length === 0) return

        setIsImporting(true)
        try {
            await onImport(parsedTransactions)
        } finally {
            setIsImporting(false)
        }
    }

    const validTransactionCount = parsedTransactions.filter(t => t.isValid).length
    const invalidTransactionCount = parsedTransactions.filter(t => !t.isValid).length

    return (
        <Stack gap="lg" px="md">
            <Group gap="xs" py="md">
                <Upload size={24} className="text-muted-foreground" />
                <Text size="xl" fw={700}>Import Bank Statement</Text>
            </Group>

            <Paper withBorder p="md" radius="md">
                <Stack gap="sm">
                    <Group gap="xs">
                        <FileText size={20} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>CSV Format Requirements</Text>
                    </Group>

                    <Stack gap="sm">
                        <Text size="sm" c="dimmed">
                            Your CSV file must contain these three columns (in any order):
                        </Text>

                        <Stack gap="xs" pl="xs">
                            <Group gap="sm">
                                <Text size="sm" fw={600} w={80}>Date:</Text>
                                <Text size="sm">YYYY-MM-DD</Text>
                            </Group>
                            <Group gap="sm">
                                <Text size="sm" fw={600} w={80}>Description:</Text>
                                <Text size="sm">Required</Text>
                            </Group>
                            <Group gap="sm">
                                <Text size="sm" fw={600} w={80}>Amount:</Text>
                                <Text size="sm">Positive for income, negative for expenses, no commas or spaces</Text>
                            </Group>
                        </Stack>
                    </Stack>

                    <Button
                        leftSection={<Download size={16} />}
                        variant="outline"
                        size="sm"
                        onClick={downloadTemplate}
                        radius="md"
                    >
                        Download CSV Template
                    </Button>
                </Stack>
            </Paper>

            <Paper withBorder p="md" radius="md">
                <Stack gap="md">
                    <Group gap="xs">
                        <Upload size={18} className="text-muted-foreground" />
                        <Text size="lg" fw={600}>Upload or Paste CSV Data</Text>
                    </Group>

                    <FileInput
                        label="Upload CSV File"
                        placeholder="Click to select a CSV file"
                        accept=".csv"
                        value={uploadedFile}
                        onChange={handleFileUpload}
                        leftSection={<Upload size={16} />}
                        clearable
                        radius="md"
                    />
                    <Textarea
                        label="Paste CSV Data"
                        placeholder="Paste your CSV data here"
                        value={csvText}
                        onChange={(e) => handleTextAreaChange(e.target.value)}
                        rows={6}
                        radius="md"
                    />
                </Stack>
            </Paper>

            {(isValidFormat !== null || formatErrors.length > 0) && (
                <Paper withBorder p="md" radius="md">
                    <Stack gap="sm">
                        {isValidFormat === true ? (
                            <Alert
                                icon={<CheckCircle size={16} />}
                                title="Format Valid"
                                color="green"
                            >
                                Successfully parsed {validTransactionCount} transaction(s)
                            </Alert>
                        ) : (
                            <Alert
                                icon={<AlertCircle size={16} />}
                                title="Format Issues"
                                color="red"
                            >
                                <Stack gap="xs">
                                    {formatErrors.map((error, index) => (
                                        <Text key={index} size="sm">{error}</Text>
                                    ))}
                                </Stack>
                            </Alert>
                        )}
                    </Stack>
                </Paper>
            )}

            {previewBalance !== null && isValidFormat && (
                <Paper withBorder p="md" radius="md">
                    <Stack gap="sm">
                        <Group gap="xs">
                            <Calculator size={18} className="text-muted-foreground" />
                            <Text size="lg" fw={600}>Balance Preview</Text>
                        </Group>
                        <Group justify="space-between">
                            <Text size="sm">Current Balance:</Text>
                            <Text size="sm" fw={500}>
                                {currencyFormatter(currency).format(currentBalance)}
                            </Text>
                        </Group>
                        <Group justify="space-between">
                            <Text size="sm" c="dimmed">Net Change:</Text>
                            <Text size="sm" fw={500} c='dimmed'>
                                {currencyFormatter(currency).format(previewBalance - currentBalance)}
                            </Text>
                        </Group>
                        <Group justify="space-between">
                            <Text size="sm">After Import:</Text>
                            <Text size="sm" fw={600}>
                                {currencyFormatter(currency).format(previewBalance)}
                            </Text>
                        </Group>
                    </Stack>
                </Paper>
            )}

            {parsedTransactions.length > 0 && (
                <Paper withBorder p="md" radius="md">
                    <Stack gap="sm">
                        <Text size="lg" fw={600}>Transaction Preview</Text>
                        <Text size="sm" c="dimmed">
                            {invalidTransactionCount > 0
                                ? `Showing errors first. ${invalidTransactionCount} invalid, ${validTransactionCount} valid transactions.`
                                : `Showing first 10 transactions. All ${validTransactionCount} transactions are valid.`
                            }
                        </Text>
                        <Table.ScrollContainer minWidth={600}>
                            <Table>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th>Date</Table.Th>
                                        <Table.Th>Description</Table.Th>
                                        <Table.Th>Amount</Table.Th>
                                        <Table.Th>Status</Table.Th>
                                        <Table.Th>Errors</Table.Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {(() => {
                                        const invalidTransactions = parsedTransactions.filter(t => !t.isValid)
                                        const validTransactions = parsedTransactions.filter(t => t.isValid)

                                        const transactionsToShow = [
                                            ...invalidTransactions.slice(0, 10),
                                            ...validTransactions.slice(0, Math.max(0, 10 - invalidTransactions.slice(0, 10).length))
                                        ]

                                        return transactionsToShow.map((transaction, index) => (
                                            <Table.Tr key={index} bg={!transaction.isValid ? 'red.0' : undefined}>
                                                <Table.Td>
                                                    <Text size="sm">
                                                        {transaction.isValid
                                                            ? transaction.date.toISOString().split('T')[0]
                                                            : 'Invalid'
                                                        }
                                                    </Text>
                                                </Table.Td>
                                                <Table.Td>
                                                    <Text size="sm" maw={200} truncate>
                                                        {transaction.description}
                                                    </Text>
                                                </Table.Td>
                                                <Table.Td>
                                                    <Text size="sm" c={transaction.amount >= 0 ? 'green' : 'red'}>
                                                        {transaction.isValid
                                                            ? currencyFormatter(currency).format(transaction.amount)
                                                            : 'Invalid'
                                                        }
                                                    </Text>
                                                </Table.Td>
                                                <Table.Td>
                                                    {transaction.isValid ? (
                                                        <Text size="sm" c="green">Valid</Text>
                                                    ) : (
                                                        <Text size="sm" c="red">Invalid</Text>
                                                    )}
                                                </Table.Td>
                                                <Table.Td>
                                                    {!transaction.isValid && transaction.errors.length > 0 ? (
                                                        <Text size="xs" c="red" maw={300} truncate title={transaction.errors.join(', ')}>
                                                            {transaction.errors.join(', ')}
                                                        </Text>
                                                    ) : (
                                                        <Text size="xs" c="dimmed">-</Text>
                                                    )}
                                                </Table.Td>
                                            </Table.Tr>
                                        ))
                                    })()}
                                </Table.Tbody>
                            </Table>
                        </Table.ScrollContainer>
                        {parsedTransactions.length > 10 && (
                            <Text size="sm" c="dimmed" ta="center">
                                ... and {parsedTransactions.length - 10} more transaction(s)
                                {invalidTransactionCount > 10 && ` (${invalidTransactionCount - 10} more with errors)`}
                            </Text>
                        )}
                    </Stack>
                </Paper>
            )}

            <Group justify="flex-end" gap="sm" pt="md">
                <Button
                    variant="outline"
                    onClick={onClose}
                    disabled={isImporting}
                    radius="md"
                >
                    Cancel
                </Button>
                <Button
                    onClick={handleImport}
                    disabled={!isValidFormat || validTransactionCount === 0 || isImporting}
                    loading={isImporting}
                    color="indigo"
                    radius="md"
                >
                    Import {validTransactionCount} Transaction{validTransactionCount !== 1 ? 's' : ''}
                </Button>
            </Group>
        </Stack>
    )
}

export default function TransactionImportWithFooter(props: Props) {
    return {
        content: <TransactionImport {...props} />,
        footer: (
            <Group justify="flex-end">
                <Button
                    variant="outline"
                    onClick={props.onClose}
                    radius="md"
                >
                    Close
                </Button>
            </Group>
        )
    }
}