export interface Transaction {
  id: number
  account_id: number
  category_id: number | null
  description: string
  amount: string
  transaction_type: 'debit' | 'credit' | 'transfer'
  occurred_on: string
  notes: string | null
  installment_total: number | null
  installment_number: number | null
  member_id: number | null
  kind?: 'regular' | 'transfer' | 'refund' | 'adjustment' | 'card_payment'
  status?: 'previsto' | 'efetivado' | 'conciliado'
  deleted_at?: string | null
  transfer_pair_id?: string | null
  /** Só o importador grava; ausente em lançamento manual. */
  dedupe_hash?: string | null
}

export interface TransactionFilters {
  year?: number
  month?: number
  account_id?: number
  member_id?: number
  type?: string
  kind?: Transaction['kind']
  status?: Transaction['status']
  category_id?: number
  q?: string
}

/**
 * A API recorta `GET /transactions` por cursor. A lista carrega sob demanda;
 * a leitura integral permanece para o fallback de compatibilidade do painel.
 */
const PER_PAGE = 50

export function useTransactions() {
  const { apiFetch } = useApi()
  const { addToast } = useToast()
  const transactions = useState<Transaction[]>('transactions', () => [])
  const isLoading = useState('transactions.loading', () => false)
  const error = useState<string | null>('transactions.error', () => null)
  const generation = useState('transactions.generation', () => 0)
  const mutationVersion = useState('transactions.mutationVersion', () => 0)
  const allLoaded = useState('transactions.allLoaded', () => false)

  // Cursor e filtros pertencem à instância que controla a lista; os modais
  // compartilham apenas as linhas e as mutações, não avançam páginas.
  const nextCursor = ref<string | undefined>()
  const isLoadingMore = ref(false)
  let pageFilters: TransactionFilters = {}
  let pageSize = PER_PAGE

  // O termo da busca vai em cabeçalho: proxies e hosts registram a query string.
  function fetchPage({ q, ...filters }: TransactionFilters, cursor?: string) {
    return apiFetch.raw<Transaction[]>('/api/v1/transactions', {
      query: { ...filters, per_page: pageSize, ...(cursor ? { cursor } : {}) },
      ...(q ? { headers: { 'X-Search': encodeURIComponent(q) } } : {}),
    })
  }

  async function fetchTransactions(
    filters: TransactionFilters = {},
    options: { progressive?: boolean; perPage?: number } = {},
  ) {
    const request = ++generation.value
    pageFilters = { ...filters }
    pageSize = options.perPage ?? PER_PAGE
    nextCursor.value = undefined
    allLoaded.value = false
    isLoadingMore.value = false
    isLoading.value = true
    error.value = null
    transactions.value = []
    try {
      const all: Transaction[] = []
      let cursor: string | undefined

      do {
        const res = await fetchPage(filters, cursor)
        if (request !== generation.value) return
        const batch = res._data ?? []
        all.push(...batch)
        if (!batch.length) break
        cursor = res.headers.get('X-Next-Cursor') || undefined
        if (options.progressive) {
          nextCursor.value = cursor
          break
        }
      } while (cursor)

      transactions.value = all
      allLoaded.value = !nextCursor.value
    } catch {
      if (request === generation.value) error.value = 'Erro ao carregar lançamentos.'
    } finally {
      if (request === generation.value) isLoading.value = false
    }
  }

  async function fetchMore() {
    const cursor = nextCursor.value
    if (!cursor || isLoading.value || isLoadingMore.value) return
    const request = generation.value
    const beforeMutation = mutationVersion.value
    isLoadingMore.value = true
    error.value = null
    try {
      const res = await fetchPage(pageFilters, cursor)
      if (request !== generation.value || beforeMutation !== mutationVersion.value) return
      const batch = res._data ?? []
      const existing = new Set(transactions.value.map(t => t.id))
      transactions.value = [...transactions.value, ...batch.filter(t => !existing.has(t.id))]
      const next = res.headers.get('X-Next-Cursor') || undefined
      nextCursor.value = batch.length && next !== cursor ? next : undefined
      allLoaded.value = !nextCursor.value
    } catch {
      if (request === generation.value) error.value = 'Erro ao carregar mais lançamentos. Tente novamente.'
    } finally {
      if (request === generation.value) isLoadingMore.value = false
    }
  }

  /**
   * Data do lançamento mais recente do usuário, ignorando o recorte de mês.
   * O painel só busca o mês corrente, então um mês vazio é indistinguível de
   * uma base vazia — e depois de importar meio ano de extrato o usuário lia
   * "nenhum lançamento" e concluía que a importação falhou (UR-1). Uma linha
   * basta para responder: `index` já ordena por occurred_on desc.
   */
  async function fetchLatestOccurredOn(filters: TransactionFilters = {}): Promise<string | null> {
    const rows = await apiFetch<Transaction[]>('/api/v1/transactions', {
      query: { ...filters, per_page: 1 },
    })
    return rows[0]?.occurred_on ?? null
  }

  async function createTransaction(payload: Partial<Transaction>) {
    const data = await apiFetch<Transaction>('/api/v1/transactions', {
      method: 'POST',
      body: payload,
    })
    mutationVersion.value++
    transactions.value = [data, ...transactions.value]
    addToast('Lançamento registrado', 'ok')
    return data
  }

  async function updateTransaction(id: number, payload: Partial<Transaction>) {
    const data = await apiFetch<Transaction>(`/api/v1/transactions/${id}`, {
      method: 'PATCH',
      body: payload,
    })
    mutationVersion.value++
    transactions.value = transactions.value.map((t) => (t.id === id ? data : t))
    addToast('Lançamento atualizado', 'ok')
    return data
  }

  async function deleteTransaction(id: number, options: { silent?: boolean } = {}) {
    await apiFetch(`/api/v1/transactions/${id}`, { method: 'DELETE' })
    mutationVersion.value++
    const removed = transactions.value.filter((t) => t.id === id)
    const pairId = removed[0]?.transfer_pair_id
    const rows = transactions.value.filter((t) => t.id === id || (pairId != null && t.transfer_pair_id === pairId))
    transactions.value = transactions.value.filter((t) => !rows.some((row) => row.id === t.id))
    if (!options.silent) {
      addToast('Lançamento removido', 'ok', 6000, {
        label: 'Desfazer',
        onClick: () => restoreTransaction(id, rows),
      })
    }
  }

  async function restoreTransaction(id: number, rows?: Transaction[]) {
    const data = await apiFetch<Transaction>(`/api/v1/transactions/${id}/restore`, { method: 'POST' })
    mutationVersion.value++
    const restoredRows = rows?.length ? rows : [data]
    const existingIds = new Set(transactions.value.map((t) => t.id))
    transactions.value = [...restoredRows.filter((row) => !existingIds.has(row.id)), ...transactions.value]
    addToast('Lançamento restaurado', 'ok')
    return data
  }

  // O extrato importado antes do UR-2 entrou sem conta. A correção é em massa
  // porque o problema é em massa: são trezentas e quarenta e cinco linhas.
  async function assignAccountToOrphans(accountId: number) {
    const data = await apiFetch<{ updated: number }>('/api/v1/transactions/assign_account', {
      method: 'POST',
      body: { account_id: accountId },
    })
    return data.updated
  }

  const totalDebits = computed(() =>
    !allLoaded.value ? null : transactions.value
      .filter((t) => t.transaction_type === 'debit')
      .reduce((s, t) => s + parseFloat(t.amount), 0)
  )
  const totalCredits = computed(() =>
    !allLoaded.value ? null : transactions.value
      .filter((t) => t.transaction_type === 'credit')
      .reduce((s, t) => s + parseFloat(t.amount), 0)
  )

  return {
    transactions,
    isLoading,
    error,
    fetchTransactions,
    fetchMore,
    mutationVersion,
    nextCursor,
    isLoadingMore,
    fetchLatestOccurredOn,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    restoreTransaction,
    assignAccountToOrphans,
    totalDebits,
    totalCredits,
  }
}
