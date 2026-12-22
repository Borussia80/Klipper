/**
 * transacoes.vue — verifica que clicar numa linha de lançamento abre o modal
 * de edição (editar-lancamento) com a transação como payload, que o botão
 * de excluir (que já usa @click.stop) não dispara essa mesma abertura, e a
 * seleção em lote (achados de QA: seleção some ao trocar de filtro, exclusão
 * em lote roda em paralelo e sobrevive a falha parcial sem travar).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Transacoes from '../transacoes.vue'

const mockOpen = vi.fn()
const mockFetchTransactions = vi.fn()
const mockFetchMore = vi.fn()
const nextCursor = ref<string | undefined>()
const mockDeleteTransaction = vi.fn()
const mockAddToast = vi.fn()
const mockError = ref<string | null>(null)

const transaction = {
  id: 7,
  account_id: 1,
  category_id: 1,
  description: 'Mercado',
  amount: '50.00',
  transaction_type: 'debit',
  occurred_on: '2026-08-10',
  notes: null,
  installment_total: null,
  installment_number: null,
  member_id: null,
}

const transaction2 = {
  ...transaction,
  id: 8,
  description: 'Farmácia',
  amount: '30.00',
}

const mockTransactions = ref<Array<typeof transaction & { transfer_pair_id?: string | null }>>([transaction])

mockNuxtImport('useModal', () => () => ({
  activeModal: ref(null),
  modalPayload: ref(null),
  open: mockOpen,
  close: vi.fn(),
}))

mockNuxtImport('useTransactions', () => () => ({
  transactions: mockTransactions,
  isLoading: ref(false),
  error: mockError,
  fetchTransactions: mockFetchTransactions,
  fetchMore: mockFetchMore,
  nextCursor,
  isLoadingMore: ref(false),
  deleteTransaction: mockDeleteTransaction,
}))

const mockAccounts = ref([
  { id: 1, name: 'Nubank' },
  { id: 2, name: 'Itaú' },
])
const mockFetchAccounts = vi.fn()
mockNuxtImport('useAccounts', () => () => ({
  accounts: mockAccounts,
  fetchAccounts: mockFetchAccounts,
}))

const mockCategories = ref([
  { id: 10, name: 'Mercado' },
  { id: 11, name: 'Saúde' },
])
const mockFetchCategories = vi.fn()
mockNuxtImport('useCategories', () => () => ({
  categories: mockCategories,
  fetchCategories: mockFetchCategories,
}))

mockNuxtImport('useToast', () => () => ({
  addToast: mockAddToast,
  removeToast: vi.fn(),
  toasts: { value: [] },
}))

/** Captura o onConfirm passado pro modal de confirmação num dos chamados de `open('confirm-delete', ...)`. */
function lastConfirmDeleteCallback() {
  const call = mockOpen.mock.calls.findLast(([name]) => name === 'confirm-delete')
  return call?.[1].onConfirm as () => Promise<void>
}

// Página de um teste anterior ainda montada reagiria à mesma rota e somaria
// chamadas às contagens.
enableAutoUnmount(afterEach)

// O filtro navega pela URL; a navegação do router só termina depois de uma
// volta do event loop, então flushPromises sozinho não basta.
async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('transacoes.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 7, 15))
    nextCursor.value = undefined
    mockTransactions.value = [transaction, transaction2]
    mockError.value = null
    mockDeleteTransaction.mockResolvedValue(undefined)
    mockFetchAccounts.mockResolvedValue(undefined)
    mockFetchCategories.mockResolvedValue(undefined)
    // Os filtros navegam pela URL; sem sessão, o middleware global de auth
    // redirecionaria toda navegação do teste para /login.
    document.cookie = 'klipper_token=token-de-teste; path=/'
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('abre o modal de edição ao clicar na linha do lançamento', async () => {
    const wrapper = await mountSuspended(Transacoes)

    await wrapper.find('.txr').trigger('click')

    expect(mockOpen).toHaveBeenCalledWith('editar-lancamento', transaction)
  })

  it('não abre o modal de edição ao clicar em excluir', async () => {
    const wrapper = await mountSuspended(Transacoes)

    await wrapper.find('.tx-delete').trigger('click')

    expect(mockOpen).not.toHaveBeenCalledWith('editar-lancamento', expect.anything())
    expect(mockOpen).toHaveBeenCalledWith('confirm-delete', expect.anything())
  })

  it('mostra CTAs de ação no estado vazio e abre o modal de novo lançamento', async () => {
    mockTransactions.value = []
    const wrapper = await mountSuspended(Transacoes)

    expect(wrapper.text()).toContain('Nenhum lançamento no período.')

    await wrapper.find('button.btn-p').trigger('click')
    expect(mockOpen).toHaveBeenCalledWith('novo-lancamento')

    const importLink = wrapper.findComponent({ name: 'NuxtLink' })
    expect(importLink.props('to')).toBe('/importar')
  })

  it('marca uma transação pelo checkbox e mostra a barra de ações em lote', async () => {
    const wrapper = await mountSuspended(Transacoes)
    expect(wrapper.find('.bulk-toolbar').exists()).toBe(false)

    await wrapper.find('.tx-checkbox').trigger('click')

    expect(wrapper.find('.bulk-toolbar').exists()).toBe(true)
    expect(wrapper.find('.bulk-count').text()).toContain('1 selecionada')
    // Marcar não deve abrir o modal de edição (o clique é @click.stop).
    expect(mockOpen).not.toHaveBeenCalledWith('editar-lancamento', expect.anything())
  })

  it('"Selecionar todas" marca todas as transações visíveis', async () => {
    const wrapper = await mountSuspended(Transacoes)
    await wrapper.find('.tx-checkbox').trigger('click')

    await wrapper.find('.bulk-link').trigger('click')

    expect(wrapper.find('.bulk-count').text()).toContain('2 selecionadas')
  })

  it('limpa a seleção ao trocar de filtro (linhas que somem não continuam marcadas)', async () => {
    const wrapper = await mountSuspended(Transacoes)
    await wrapper.find('.tx-checkbox').trigger('click')
    expect(wrapper.find('.bulk-toolbar').exists()).toBe(true)

    // O filtro começa em "Todos" — precisa mudar de fato pro watch disparar.
    await wrapper.findAll('button.pill')[1].trigger('click') // "Entradas"
    await settle()

    expect(wrapper.find('.bulk-toolbar').exists()).toBe(false)
  })

  it('exclui em lote e some com toast de resumo', async () => {
    const wrapper = await mountSuspended(Transacoes)
    await wrapper.find('.tx-checkbox').trigger('click')
    const checkboxes = wrapper.findAll('.tx-checkbox')
    await checkboxes[1].trigger('click')

    await wrapper.findAll('.btn.btn-g')
      .find((b) => b.text().includes('Excluir selecionadas'))!
      .trigger('click')

    const onConfirm = lastConfirmDeleteCallback()
    await onConfirm()

    expect(mockDeleteTransaction).toHaveBeenCalledWith(7, { silent: true })
    expect(mockDeleteTransaction).toHaveBeenCalledWith(8, { silent: true })
    expect(mockAddToast).toHaveBeenCalledWith('2 lançamentos removidos', 'ok')
  })

  // PERF-08: 500 itens não podem virar 500 DELETEs simultâneos.
  it('exclui em lote com no máximo 4 exclusões em voo', async () => {
    mockTransactions.value = Array.from({ length: 10 }, (_, i) => ({ ...transaction, id: 100 + i }))
    let inFlight = 0
    let peak = 0
    mockDeleteTransaction.mockImplementation(async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 0))
      inFlight -= 1
    })

    const wrapper = await mountSuspended(Transacoes)
    for (const checkbox of wrapper.findAll('.tx-checkbox')) await checkbox.trigger('click')
    await wrapper.findAll('.btn.btn-g')
      .find((b) => b.text().includes('Excluir selecionadas'))!
      .trigger('click')
    await lastConfirmDeleteCallback()()

    expect(mockDeleteTransaction).toHaveBeenCalledTimes(10)
    expect(peak, 'no máximo 4 DELETEs ao mesmo tempo').toBe(4)
    expect(mockAddToast).toHaveBeenCalledWith('10 lançamentos removidos', 'ok')
  })

  // O backend apaga as duas pontas da transferência num DELETE só; o segundo
  // DELETE gravaria outro TRANSACTION_DELETED no log de auditoria.
  it('com as duas pontas de uma transferência selecionadas, envia um DELETE só', async () => {
    mockTransactions.value = [
      { ...transaction, id: 20, transfer_pair_id: 'par-5' },
      { ...transaction, id: 21, transfer_pair_id: 'par-5', transaction_type: 'credit' },
      { ...transaction2, id: 22 },
    ]

    const wrapper = await mountSuspended(Transacoes)
    for (const checkbox of wrapper.findAll('.tx-checkbox')) await checkbox.trigger('click')
    await wrapper.findAll('.btn.btn-g')
      .find((b) => b.text().includes('Excluir selecionadas'))!
      .trigger('click')
    await lastConfirmDeleteCallback()()
    await wrapper.vm.$nextTick()

    expect(mockDeleteTransaction).toHaveBeenCalledTimes(2)
    expect(mockDeleteTransaction).toHaveBeenCalledWith(20, { silent: true })
    expect(mockDeleteTransaction).toHaveBeenCalledWith(22, { silent: true })
    expect(mockAddToast).toHaveBeenCalledWith('3 lançamentos removidos', 'ok')
    expect(wrapper.find('.bulk-toolbar').exists(), 'nada fica selecionado').toBe(false)
  })

  it('se a exclusão da transferência falha, as duas pontas continuam selecionadas', async () => {
    mockTransactions.value = [
      { ...transaction, id: 20, transfer_pair_id: 'par-5' },
      { ...transaction, id: 21, transfer_pair_id: 'par-5', transaction_type: 'credit' },
    ]
    mockDeleteTransaction.mockRejectedValue(new Error('network error'))

    const wrapper = await mountSuspended(Transacoes)
    for (const checkbox of wrapper.findAll('.tx-checkbox')) await checkbox.trigger('click')
    await wrapper.findAll('.btn.btn-g')
      .find((b) => b.text().includes('Excluir selecionadas'))!
      .trigger('click')
    await lastConfirmDeleteCallback()()
    await wrapper.vm.$nextTick()

    expect(mockAddToast).toHaveBeenCalledWith('Não foi possível excluir 2 lançamentos.', 'alert')
    expect(wrapper.find('.bulk-count').text()).toContain('2 selecionadas')
  })

  it('mantém selecionados só os que falharam, quando a exclusão em lote falha parcialmente', async () => {
    mockDeleteTransaction.mockImplementation((id: number) =>
      id === 8 ? Promise.reject(new Error('network error')) : Promise.resolve(undefined),
    )

    const wrapper = await mountSuspended(Transacoes)
    await wrapper.find('.tx-checkbox').trigger('click')
    const checkboxes = wrapper.findAll('.tx-checkbox')
    await checkboxes[1].trigger('click')

    await wrapper.findAll('.btn.btn-g')
      .find((b) => b.text().includes('Excluir selecionadas'))!
      .trigger('click')

    const onConfirm = lastConfirmDeleteCallback()
    await onConfirm()
    await wrapper.vm.$nextTick()

    expect(mockAddToast).toHaveBeenCalledWith('1 lançamento removido', 'ok')
    expect(mockAddToast).toHaveBeenCalledWith('Não foi possível excluir 1 lançamento.', 'alert')
    // Só o que falhou (id 8) continua selecionado — dá pra tentar excluir de novo.
    expect(wrapper.find('.bulk-count').text()).toContain('1 selecionada')
  })

  it('alterna entre visualização compacta e confortável', async () => {
    const wrapper = await mountSuspended(Transacoes)
    const toggle = wrapper.find('button[aria-label="Visualização compacta"]')
    expect(toggle.exists()).toBe(true)

    await toggle.trigger('click')

    expect(wrapper.find('button[aria-label="Visualização confortável"]').exists()).toBe(true)
    expect(wrapper.find('.txr.is-compact').exists()).toBe(true)
  })

  it('mostra o erro de carregamento em vez de uma lista vazia sem explicação', async () => {
    mockTransactions.value = []
    mockError.value = 'Erro ao carregar lançamentos.'
    const wrapper = await mountSuspended(Transacoes)

    expect(wrapper.find('[role="alert"]').text()).toContain('Erro ao carregar lançamentos.')
  })

  it('troca para o mês anterior e busca as transações daquele período', async () => {
    const wrapper = await mountSuspended(Transacoes)
    await wrapper.find('button[aria-label="Mês anterior"]').trigger('click')

    expect(mockFetchTransactions).toHaveBeenCalledWith(expect.objectContaining({ year: expect.any(Number), month: expect.any(Number) }), { progressive: true })
  })
  it('identifica a seleção como parcial, carrega mais e filtra no servidor', async () => {
    nextCursor.value = 'page-2'
    const wrapper = await mountSuspended(Transacoes)
    expect(wrapper.text()).toContain('2 lançamentos carregados')
    await wrapper.find('.tx-checkbox').trigger('click')
    expect(wrapper.text()).toContain('Selecionar carregadas (2)')
    await wrapper.findAll('button').find(button => button.text().includes('Carregar mais lançamentos'))!.trigger('click')
    expect(mockFetchMore).toHaveBeenCalledOnce()
    await wrapper.findAll('button.pill')[1].trigger('click')
    await settle()
    expect(mockFetchTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'credit' }), { progressive: true })
  })


  // UX-09 (parte 1): recorte combinável com os filtros que a API já aceita,
  // guardado na URL para voltar/avançar restaurar o que estava na tela. A URL
  // leva só ids e valores fixos, nunca texto de lançamento.
  describe('filtros de movimento na URL (UX-09)', () => {
    function lastFilters() {
      return mockFetchTransactions.mock.calls.at(-1)?.[0]
    }

    it('aplica o recorte que vem na URL', async () => {
      await mountSuspended(Transacoes, { route: '/transacoes?mes=2026-07&tipo=debit&conta=2&situacao=previsto' })
      await settle()

      expect(lastFilters()).toEqual({ year: 2026, month: 7, type: 'debit', account_id: 2, status: 'previsto' })
    })

    it('ignora valores inválidos da URL', async () => {
      await mountSuspended(Transacoes, { route: '/transacoes?mes=junho&tipo=xyz&conta=abc&situacao=perdido' })
      await settle()

      expect(lastFilters()).toEqual({ year: 2026, month: 8 })
    })

    it('escolher a conta grava na URL, busca no servidor e mostra um chip removível', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()

      await wrapper.get('select[aria-label="Conta"]').setValue('1')
      await settle()

      expect(wrapper.vm.$router.currentRoute.value.query.conta).toBe('1')
      expect(lastFilters()).toEqual(expect.objectContaining({ account_id: 1 }))
      const chip = wrapper.get('[data-testid="filter-chip-conta"]')
      expect(chip.text()).toContain('Nubank')

      await chip.get('button').trigger('click')
      await settle()

      expect(wrapper.vm.$router.currentRoute.value.query.conta).toBeUndefined()
      expect(lastFilters()).not.toHaveProperty('account_id')
    })

    it('situação combina com tipo e conta', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?tipo=credit&conta=2' })
      await settle()

      await wrapper.get('select[aria-label="Situação"]').setValue('efetivado')
      await settle()

      expect(lastFilters()).toEqual(expect.objectContaining({ type: 'credit', account_id: 2, status: 'efetivado' }))
    })

    it('"Limpar filtros" remove tipo, conta e situação e mantém o mês', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?mes=2026-07&tipo=debit&conta=2&situacao=previsto' })
      await settle()

      await wrapper.findAll('button').find((b) => b.text().includes('Limpar filtros'))!.trigger('click')
      await settle()

      expect(wrapper.vm.$router.currentRoute.value.query).toEqual({ mes: '2026-07' })
      expect(lastFilters()).toEqual({ year: 2026, month: 7 })
    })

    it('sem filtro ativo, não mostra chips nem "Limpar filtros"', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()

      expect(wrapper.find('[data-testid^="filter-chip-"]').exists()).toBe(false)
      expect(wrapper.findAll('button').some((b) => b.text().includes('Limpar filtros'))).toBe(false)
    })

    it('voltar no histórico do navegador restaura o recorte anterior', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?conta=1' })
      await settle()
      await wrapper.get('select[aria-label="Conta"]').setValue('2')
      await settle()

      await wrapper.vm.$router.push({ query: { conta: '1' } })
      await settle()

      expect(lastFilters()).toEqual(expect.objectContaining({ account_id: 1 }))
      expect((wrapper.get('select[aria-label="Conta"]').element as HTMLSelectElement).value).toBe('1')
    })

    it('trocar a conta limpa a seleção do lote', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()
      await wrapper.find('.tx-checkbox').trigger('click')
      expect(wrapper.find('.bulk-toolbar').exists()).toBe(true)

      await wrapper.get('select[aria-label="Conta"]').setValue('1')
      await settle()

      expect(wrapper.find('.bulk-toolbar').exists()).toBe(false)
    })

    // UX-09 (parte 2): categoria vai para a URL como id; o texto da busca vai
    // só para a API, nunca para a URL da página.
    it('categoria grava o id na URL, busca no servidor e vira chip', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()

      await wrapper.get('select[aria-label="Categoria"]').setValue('11')
      await settle()

      expect(wrapper.vm.$router.currentRoute.value.query.categoria).toBe('11')
      expect(lastFilters()).toEqual(expect.objectContaining({ category_id: 11 }))
      expect(wrapper.get('[data-testid="filter-chip-categoria"]').text()).toContain('Saúde')
    })

    it('busca por Enter vai à API e não aparece na URL', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?conta=1' })
      await settle()

      await wrapper.get('input[type="search"]').setValue('Farmácia')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()

      expect(lastFilters()).toEqual(expect.objectContaining({ account_id: 1, q: 'Farmácia' }))
      expect(wrapper.vm.$router.currentRoute.value.fullPath).not.toContain('Farm')
      expect(wrapper.get('[data-testid="filter-chip-busca"]').text()).toContain('Farmácia')
    })

    it('remover o chip da busca refaz a consulta sem o termo', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()
      await wrapper.get('input[type="search"]').setValue('uber')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()

      await wrapper.get('[data-testid="filter-chip-busca"] button').trigger('click')
      await settle()

      expect(lastFilters()).not.toHaveProperty('q')
      expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('')
    })

    it('"Limpar filtros" também limpa a busca e a categoria', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?categoria=10' })
      await settle()
      await wrapper.get('input[type="search"]').setValue('uber')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()

      await wrapper.findAll('button').find((b) => b.text().includes('Limpar filtros'))!.trigger('click')
      await settle()

      expect(lastFilters()).toEqual({ year: 2026, month: 8 })
    })

    it('"Limpar filtros" com busca e outros filtros faz uma consulta só', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?categoria=10' })
      await settle()
      await wrapper.get('input[type="search"]').setValue('uber')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()
      mockFetchTransactions.mockClear()

      await wrapper.findAll('button').find((b) => b.text().includes('Limpar filtros'))!.trigger('click')
      await settle()

      expect(mockFetchTransactions).toHaveBeenCalledTimes(1)
    })

    it('"Limpar filtros" funciona só com a busca ativa', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()
      await wrapper.get('input[type="search"]').setValue('uber')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()
      mockFetchTransactions.mockClear()

      await wrapper.findAll('button').find((b) => b.text().includes('Limpar filtros'))!.trigger('click')
      await settle()

      expect(mockFetchTransactions).toHaveBeenCalledTimes(1)
      expect(lastFilters()).not.toHaveProperty('q')
    })

    it('mudar a busca limpa a seleção do lote', async () => {
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes' })
      await settle()
      await wrapper.find('.tx-checkbox').trigger('click')

      await wrapper.get('input[type="search"]').setValue('mercado')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()

      expect(wrapper.find('.bulk-toolbar').exists()).toBe(false)
    })

    // Um lançamento criado ou restaurado entra na lista local mesmo fora do
    // recorte; a tela só mostra o que bate com os filtros ativos.
    it('a lista mostra só o que bate com categoria e busca, sem diferenciar maiúsculas', async () => {
      mockTransactions.value = [
        { ...transaction, id: 30, category_id: 11, description: 'Farmácia Central' },
        { ...transaction, id: 31, category_id: 11, description: 'Consulta' },
        { ...transaction, id: 32, category_id: 10, description: 'FARMÁCIA do mercado' },
      ]
      const wrapper = await mountSuspended(Transacoes, { route: '/transacoes?categoria=11' })
      await settle()
      await wrapper.get('input[type="search"]').setValue('farmácia')
      await wrapper.get('form[role="search"]').trigger('submit')
      await settle()

      const text = wrapper.text()
      expect(text).toContain('Farmácia Central')
      expect(text).not.toContain('Consulta')
      expect(text).not.toContain('FARMÁCIA do mercado')
    })
  })
})
