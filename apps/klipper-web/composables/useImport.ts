export interface ImportResult {
  imported: number
  duplicates: number
  errors: string[]
}

export interface PreviewRow {
  occurred_on: string
  description: string
  amount: string
  installment_number: number | null
  installment_total: number | null
  page: number
  metadata: Record<string, unknown>
  suggested_member_id?: number | null
  member_id?: number | null
  token: string
  kind?: 'transfer'
  own_transfer?: {
    state: 'paired' | 'to_link' | 'investment'
    counterpart: 'file' | 'existing' | null
  } | null
}

export interface PreviewWarning {
  page: number
  reason: string
}

export interface PreviewResponse {
  adapter: string
  rows: PreviewRow[]
  warnings: PreviewWarning[]
}

// Lote de importação: o registro IMPORT_DATA do log de auditoria. Os anteriores
// ao UX-10 têm `metadata` vazio.
export interface ImportLot {
  id: number
  status: 'success' | 'failure'
  created_at: string
  record_count: number
  metadata: {
    source?: string | null
    account_id?: number
    imported?: number
    duplicates?: number
    errors?: number
    transaction_ids?: number[]
  }
}

const SOURCE_LABELS: Record<string, string> = {
  csv: 'CSV',
  itau_extrato: 'Extrato Itaú (conta-corrente)',
  itau_fatura: 'Fatura Itaú (cartão de crédito)',
  nubank_fatura: 'Fatura Nubank (cartão de crédito)',
  santander_extrato: 'Extrato Santander',
  btg_extrato: 'Extrato BTG',
}

export function importSourceLabel(source?: string | null): string {
  return source ? SOURCE_LABELS[source] ?? source : 'Origem não registrada'
}

export function useImport() {
  const { apiFetch } = useApi()
  const result = ref<ImportResult | null>(null)
  const preview = ref<PreviewResponse | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function previewFile(file: File, accountId?: number) {
    isLoading.value = true
    error.value = null
    preview.value = null
    try {
      const body = new FormData()
      body.append('file', file)
      if (accountId) body.append('account_id', String(accountId))
      preview.value = await apiFetch<PreviewResponse>('/api/v1/imports/preview', {
        method: 'POST',
        body,
      })
    } catch {
      error.value = 'Erro ao processar arquivo. Verifique o formato e tente novamente.'
    } finally {
      isLoading.value = false
    }
  }

  async function previewCsvFile(file: File, accountId?: number) {
    isLoading.value = true
    error.value = null
    preview.value = null
    try {
      const body = new FormData()
      body.append('file', file)
      if (accountId) body.append('account_id', String(accountId))
      preview.value = await apiFetch<PreviewResponse>('/api/v1/imports/csv_preview', {
        method: 'POST',
        body,
      })
    } catch (requestError) {
      const backendError = (requestError as { data?: { error?: unknown } }).data?.error
      error.value = typeof backendError === 'string'
        ? backendError
        : 'Erro ao processar arquivo. Verifique o formato e tente novamente.'
    } finally {
      isLoading.value = false
    }
  }

  async function confirmImport(rows: PreviewRow[], accountId?: number) {
    isLoading.value = true
    error.value = null
    try {
      result.value = await apiFetch<ImportResult>('/api/v1/imports/confirm', {
        method: 'POST',
        body: { rows, account_id: accountId },
      })
      preview.value = null
    } catch {
      error.value = 'Erro ao confirmar importação. Tente novamente.'
    } finally {
      isLoading.value = false
    }
  }

  function fetchImports() {
    return apiFetch<ImportLot[]>('/api/v1/audit_logs', { query: { event_type: 'IMPORT_DATA' } })
  }

  function reset() {
    result.value = null
    preview.value = null
    error.value = null
  }

  return { result, preview, isLoading, error, previewFile, previewCsvFile, confirmImport, fetchImports, reset }
}
