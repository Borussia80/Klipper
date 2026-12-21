import type { Ref } from 'vue'

export interface CategorySpending {
  category_id: number | null
  category_name: string
  category_icon: string | null
  total: number
  count: number
}

export interface MonthlyReport {
  year: number
  month: number
  total_debits: number
  total_credits: number
  net: number
  by_category: CategorySpending[]
  income_highlight?: { category_id: number; amount: string; occurred_on: string } | null
}

export interface NetWorthReport {
  accounts_total: number
  investments_cost: number
  net_worth: number
  accounts: { id: number; name: string; balance: number }[]
  investments_by_type: { investment_type: string; total_cost: number }[]
}

export interface NetWorthHistoryPoint {
  year: number
  month: number
  net_worth: number
}

export interface NetWorthHistoryReport {
  period: string
  points: NetWorthHistoryPoint[]
}

export interface DataHealthReport {
  transactions: number
  uncategorized: number
  without_account: number
}

export interface MonthlySeriesPoint {
  year: number
  month: number
  total_credits: number
  total_debits: number
  net: number
}

export interface MonthlySeriesReport {
  points: MonthlySeriesPoint[]
}

export interface NaturezaSplitRow {
  natureza: 'fixo' | 'cartao_parcelamento' | 'variavel'
  total: number
  pct: number
}

export interface NaturezaSplitReport {
  year: number
  month: number
  total: number
  by_natureza: NaturezaSplitRow[]
}

export interface ReimbursementCoverageRow {
  category_id: number
  category_name: string
  category_icon: string | null
  reimbursed_by_category_name: string
  spent: number
  reimbursed: number
  coverage_pct: number | null
  historical_avg_pct: number | null
  months_considered: number
  alert: boolean
}

export interface ReimbursementCoverageReport {
  year: number
  month: number
  categories: ReimbursementCoverageRow[]
}

export interface DebtRankingRow {
  account_id: number
  name: string
  institution: string | null
  saldo_fatura_atual: number
  pagamento_minimo: number | null
  juros_rotativo_am: number
  juros_rotativo_aa: number | null
  iof_projetado: number | null
  encargos: number
  saldo_projetado_proximo_mes: number
  saldo_atualizado_em: string | null
}

export interface DebtRankingReport {
  cards: DebtRankingRow[]
}

export function useReports() {
  const { apiFetch } = useApi()
  const monthly = ref<MonthlyReport | null>(null)
  const netWorth = ref<NetWorthReport | null>(null)
  const netWorthHistory = ref<NetWorthHistoryReport | null>(null)
  const monthlySeries = ref<MonthlySeriesReport | null>(null)
  const dataHealth = ref<DataHealthReport | null>(null)
  const naturezaSplit = ref<NaturezaSplitReport | null>(null)
  const reimbursementCoverage = ref<ReimbursementCoverageReport | null>(null)
  const debtRanking = ref<DebtRankingReport | null>(null)
  // Uma versão por relatório: respostas de recortes antigos não podem atualizar
  // dados, erro ou loading do recorte atual.
  const versions = new Map<string, number>()
  const pending = reactive(new Set<string>())
  const errors = reactive(new Map<string, string>())
  const isLoading = computed(() => pending.size > 0)
  const error = computed(() => errors.values().next().value ?? null)

  async function load<T>(key: string, target: Ref<T | null>, message: string, fetch: () => Promise<T>) {
    const version = (versions.get(key) ?? 0) + 1
    versions.set(key, version)
    pending.add(key)
    errors.delete(key)
    target.value = null
    try {
      const data = await fetch()
      if (versions.get(key) === version) target.value = data
    } catch {
      if (versions.get(key) === version) errors.set(key, message)
    } finally {
      if (versions.get(key) === version) pending.delete(key)
    }
  }

  async function fetchMonthly(year?: number, month?: number, memberId?: number) {
    const now = new Date()
    await load('monthly', monthly, 'Erro ao carregar relatório mensal.', () => apiFetch<MonthlyReport>('/api/v1/reports/monthly', {
      query: {
        year: year ?? now.getFullYear(),
        month: month ?? now.getMonth() + 1,
        member_id: memberId,
      },
    }))
  }

  async function fetchNetWorth() {
    await load('netWorth', netWorth, 'Erro ao carregar patrimônio.', () => apiFetch<NetWorthReport>('/api/v1/reports/net_worth'))
  }

  async function fetchNetWorthHistory(period?: '3m' | '6m' | '1a' | 'max') {
    await load('netWorthHistory', netWorthHistory, 'Erro ao carregar histórico de patrimônio.', () => apiFetch<NetWorthHistoryReport>('/api/v1/reports/net_worth_history', {
      query: period && period !== 'max' ? { period } : {},
    }))
  }

  async function fetchDataHealth() {
    await load('dataHealth', dataHealth, 'Erro ao carregar a saúde dos dados.', () => apiFetch<DataHealthReport>('/api/v1/reports/data_health'))
  }

  // A janela inteira vem em uma resposta só: o gráfico de tendência com seis
  // chamadas de fetchMonthly seriam seis idas ao servidor para desenhar uma linha.
  async function fetchMonthlySeries(year?: number, month?: number, months?: number, memberId?: number) {
    const now = new Date()
    await load('monthlySeries', monthlySeries, 'Erro ao carregar a série mensal.', () => apiFetch<MonthlySeriesReport>('/api/v1/reports/monthly_series', {
      query: {
        year: year ?? now.getFullYear(),
        month: month ?? now.getMonth() + 1,
        months: months,
        member_id: memberId,
      },
    }))
  }

  async function fetchNaturezaSplit(year?: number, month?: number, memberId?: number) {
    const now = new Date()
    await load('naturezaSplit', naturezaSplit, 'Erro ao carregar composição de gastos.', () => apiFetch<NaturezaSplitReport>('/api/v1/reports/natureza_split', {
      query: {
        year: year ?? now.getFullYear(),
        month: month ?? now.getMonth() + 1,
        member_id: memberId,
      },
    }))
  }

  async function fetchReimbursementCoverage(year?: number, month?: number, categoryId?: number) {
    const now = new Date()
    await load('reimbursementCoverage', reimbursementCoverage, 'Erro ao carregar cobertura de reembolso.', () => apiFetch<ReimbursementCoverageReport>('/api/v1/reports/reimbursement_coverage', {
      query: {
        year: year ?? now.getFullYear(),
        month: month ?? now.getMonth() + 1,
        category_id: categoryId,
      },
    }))
  }

  async function fetchDebtRanking() {
    await load('debtRanking', debtRanking, 'Erro ao carregar prioridade de quitação.', () => apiFetch<DebtRankingReport>('/api/v1/reports/debt_ranking'))
  }

  return {
    monthly,
    netWorth,
    netWorthHistory,
    monthlySeries,
    dataHealth,
    naturezaSplit,
    reimbursementCoverage,
    debtRanking,
    isLoading,
    error,
    fetchMonthly,
    fetchNetWorth,
    fetchNetWorthHistory,
    fetchMonthlySeries,
    fetchDataHealth,
    fetchNaturezaSplit,
    fetchReimbursementCoverage,
    fetchDebtRanking,
  }
}
