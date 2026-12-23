import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Orcamento from '../orcamento.vue'

const mockFetchSummary = vi.fn()
const mockSummary = ref<unknown[]>([])
const mockTotals = ref({ amount_limit: 0, spent: 0 })
const summaryLoading = ref(false)
const summaryError = ref<string | null>(null)
const mockFetchCategories = vi.fn()
const mockFetchReimbursementCoverage = vi.fn()

mockNuxtImport('useBudgets', () => () => ({
  summary: mockSummary, totals: mockTotals, isLoading: summaryLoading, error: summaryError, fetchSummary: mockFetchSummary,
}))
mockNuxtImport('useCategories', () => () => ({ categories: ref([]), fetchCategories: mockFetchCategories }))
mockNuxtImport('useReports', () => () => ({
  reimbursementCoverage: ref(null), isLoading: ref(false), error: ref(null), fetchReimbursementCoverage: mockFetchReimbursementCoverage,
}))

describe('orcamento.vue — seletor de período', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    summaryLoading.value = false
    summaryError.value = null
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 15, 12, 0, 0))
  })

  afterEach(() => vi.useRealTimers())

  it('não exibe totais zerados durante carregamento ou falha', async () => {
    summaryLoading.value = true
    const wrapper = await mountSuspended(Orcamento)
    expect(wrapper.text()).not.toContain('Livre no ciclo')
    summaryLoading.value = false
    summaryError.value = 'Erro ao carregar orçamento.'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).not.toContain('Livre no ciclo')
    expect(wrapper.text()).toContain('Erro ao carregar orçamento.')
    wrapper.unmount()
  })

  it('mostra o total do servidor, sem somar o limite da subcategoria ao da categoria', async () => {
    const row = { category_icon: 'cart', natureza: 'variavel', recorrencia: 'rotineiro', months_present: 1, months_total: 6 }
    mockSummary.value = [
      { ...row, category_id: 1, category_name: 'Moradia', amount_limit: 3000, spent: 1900, pct_used: 63.3 },
      { ...row, category_id: 2, category_name: 'Aluguel', amount_limit: 2000, spent: 1800, pct_used: 90 },
    ]
    mockTotals.value = { amount_limit: 3000, spent: 1900 }
    const wrapper = await mountSuspended(Orcamento)
    const tiles = wrapper.findAll('.plbl').map((label) => label.element.parentElement?.textContent ?? '')

    expect(tiles.find((t) => t.startsWith('Alocado'))).toMatch(/3\.000,00/)
    expect(tiles.find((t) => t.startsWith('Gasto'))).toMatch(/1\.900,00/)
    expect(wrapper.text()).toMatch(/1\.100,00/)
    mockSummary.value = []
    mockTotals.value = { amount_limit: 0, spent: 0 }
    wrapper.unmount()
  })

  it('recarrega resumo e reembolsos ao navegar para o mês anterior e voltar ao atual', async () => {
    const wrapper = await mountSuspended(Orcamento)
    expect(wrapper.text()).toContain('16 dias restantes')
    expect(mockFetchSummary).toHaveBeenCalledWith(2026, 10)
    expect(mockFetchReimbursementCoverage).toHaveBeenCalledWith(2026, 10)

    await wrapper.find('button[aria-label="Mês anterior"]').trigger('click')
    expect(wrapper.text()).toContain('Período encerrado')
    expect(mockFetchSummary).toHaveBeenLastCalledWith(2026, 9)
    expect(mockFetchReimbursementCoverage).toHaveBeenLastCalledWith(2026, 9)

    await wrapper.find('button[aria-label$="voltar ao mês atual"]').trigger('click')
    expect(mockFetchSummary).toHaveBeenLastCalledWith(2026, 10)
    await wrapper.find('button[aria-label="Próximo mês"]').trigger('click')
    expect(wrapper.text()).toContain('Período planejado')
  })
})
