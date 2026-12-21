import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Orcamento from '../orcamento.vue'

const mockFetchSummary = vi.fn()
const summaryLoading = ref(false)
const summaryError = ref<string | null>(null)
const mockFetchCategories = vi.fn()
const mockFetchReimbursementCoverage = vi.fn()

mockNuxtImport('useBudgets', () => () => ({
  summary: ref([]), isLoading: summaryLoading, error: summaryError, fetchSummary: mockFetchSummary,
}))
mockNuxtImport('useCategories', () => () => ({ fetchCategories: mockFetchCategories }))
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
