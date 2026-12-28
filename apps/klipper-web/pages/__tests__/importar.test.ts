/**
 * importar.vue — UR-2. A primeira importação real entrou com "Sem conta
 * vinculada" (o padrão do seletor) e deixou 345 transações sem origem: saldo
 * por conta e patrimônio nascem quebrados sem nenhum aviso. A conta de destino
 * passou a ser obrigatória, e quem ainda não tem nenhuma cadastra ali mesmo.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref, nextTick } from 'vue'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Importar from '../importar.vue'

const mockOpen = vi.fn()
const mockAccounts = ref<{ id: number; name: string }[]>([])
const mockPreview = ref<unknown>(null)
const mockIsLoading = ref(false)
const mockConfirmImport = vi.fn()
const mockFetchImports = vi.fn()
const mockPreviewFile = vi.fn()
const mockPreviewCsvFile = vi.fn()

mockNuxtImport('useAccounts', () => () => ({
  accounts: mockAccounts,
  fetchAccounts: vi.fn(),
}))

mockNuxtImport('useMembers', () => () => ({
  members: ref([]),
  fetchMembers: vi.fn(),
}))

mockNuxtImport('useModal', () => () => ({
  activeModal: ref(null),
  modalPayload: ref(null),
  open: mockOpen,
  close: vi.fn(),
}))

mockNuxtImport('useImport', () => () => ({
  result: ref(null),
  preview: mockPreview,
  isLoading: mockIsLoading,
  error: ref(null),
  fetchImports: mockFetchImports,
  previewFile: mockPreviewFile,
  previewCsvFile: mockPreviewCsvFile,
  confirmImport: mockConfirmImport,
  reset: vi.fn(),
}))

let wrapper: VueWrapper | null = null

describe('importar.vue — conta de destino obrigatória', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAccounts.value = []
    mockPreview.value = null
    mockIsLoading.value = false
    mockFetchImports.mockResolvedValue([])
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('não oferece mais importar sem conta vinculada', async () => {
    mockAccounts.value = [{ id: 1, name: 'Conta corrente' }]

    wrapper = await mountSuspended(Importar)

    const options = wrapper.findAll('#import-account option')
    expect(options.map((o) => o.text())).toEqual(['Selecione a conta', 'Conta corrente'])
    expect(options[0].attributes('disabled')).toBeDefined()
  })

  it('sem nenhuma conta cadastrada, explica o problema e abre o cadastro', async () => {
    wrapper = await mountSuspended(Importar)

    const aviso = wrapper.find('[data-testid="import-sem-conta"]')
    expect(aviso.exists()).toBe(true)
    expect(wrapper.find('#import-account').exists()).toBe(false)

    await aviso.find('button').trigger('click')
    expect(mockOpen).toHaveBeenCalledWith('nova-conta')
  })

  it('com arquivo escolhido, o upload só libera depois da conta', async () => {
    mockAccounts.value = [{ id: 1, name: 'Conta corrente' }]

    wrapper = await mountSuspended(Importar)
    const vm = wrapper.vm as unknown as { selectedFile: File | null; selectedAccountId: number | undefined }
    vm.selectedFile = new File(['Data,Descrição,Valor'], 'extrato.csv', { type: 'text/csv' })
    await nextTick()

    const upload = () => wrapper!.findAll('button').find((b) => b.text().includes('Analisar arquivo'))
    expect(upload()?.attributes('disabled')).toBeDefined()

    vm.selectedAccountId = 1
    await nextTick()

    expect(upload()?.attributes('disabled')).toBeUndefined()
  })

  it('pré-seleciona só a transferência pareada e confirma kind transfer sem alterar linha comum', async () => {
    mockPreview.value = {
      adapter: 'itau_extrato', warnings: [], rows: [
        { occurred_on: '2026-06-01', description: 'Transferência pareada', amount: '-10.00', installment_number: null, installment_total: null, page: 1, metadata: {}, token: 'a', own_transfer: { state: 'paired', counterpart: 'existing' } },
        { occurred_on: '2026-06-02', description: 'Compra comum', amount: '-20.00', installment_number: null, installment_total: null, page: 1, metadata: {}, token: 'b', own_transfer: null },
      ],
    }
    wrapper = await mountSuspended(Importar)
    await nextTick()

    expect(wrapper.text()).toContain('Transferência entre minhas contas')
    const checkboxes = wrapper.findAll('input[type="checkbox"]')
    expect((checkboxes[0].element as HTMLInputElement).checked).toBe(true)
    expect((checkboxes[1].element as HTMLInputElement).checked).toBe(true)
    expect((checkboxes[2].element as HTMLInputElement).checked).toBe(true)

    await wrapper.findAll('button').find((button) => button.text().includes('Confirmar importação'))!.trigger('click')
    expect(mockConfirmImport).toHaveBeenCalledWith([
      expect.objectContaining({ token: 'a', kind: 'transfer' }),
      expect.objectContaining({ token: 'b' }),
    ], undefined)
    expect(mockConfirmImport.mock.calls[0][0][1]).not.toHaveProperty('kind')
  })

  it('para CSV abre a prévia, mostra avisos e confirma os tokens selecionados', async () => {
    mockAccounts.value = [{ id: 7, name: 'Conta corrente' }]
    wrapper = await mountSuspended(Importar)
    const vm = wrapper.vm as unknown as { selectedFile: File | null; selectedAccountId: number | undefined; handleUpload: () => Promise<void> }
    vm.selectedFile = new File(['Data,Descrição,Valor'], 'extrato.csv', { type: 'text/csv' })
    vm.selectedAccountId = 7

    await vm.handleUpload()
    expect(mockPreviewCsvFile).toHaveBeenCalledWith(expect.any(File), 7)

    mockPreview.value = {
      adapter: 'csv',
      warnings: [{ page: 6, reason: 'Data inválida' }],
      rows: [{ occurred_on: '2026-06-02', description: 'PIX entre minhas contas', amount: '-10.00', installment_number: null, installment_total: null, page: 2, metadata: {}, token: 'csv-token', own_transfer: { state: 'paired', counterpart: 'file' } }],
    }
    await nextTick()

    expect(wrapper.text()).toContain('PIX entre minhas contas')
    expect(wrapper.text()).toContain('Linha 6: Data inválida')
    expect(wrapper.text()).toContain('Transferência entre minhas contas')

    await wrapper.findAll('button').find((button) => button.text().includes('Confirmar importação'))!.trigger('click')
    expect(mockConfirmImport).toHaveBeenCalledWith([
      expect.objectContaining({ token: 'csv-token', kind: 'transfer' }),
    ], 7)
  })

  // D5: trocar a conta durante a análise gravava os lançamentos na conta trocada.
  it.each([
    ['CSV', 'extrato.csv', 'text/csv', mockPreviewCsvFile],
    ['PDF', 'extrato.pdf', 'application/pdf', mockPreviewFile],
  ])('%s: confirma na conta analisada, mesmo com tentativa de troca durante a análise', async (_format, name, type, previewMock) => {
    mockAccounts.value = [{ id: 7, name: 'Conta A' }, { id: 8, name: 'Conta B' }]
    let finishPreview!: () => void
    previewMock.mockImplementationOnce(async () => {
      mockIsLoading.value = true
      await new Promise<void>((resolve) => { finishPreview = resolve })
      mockPreview.value = {
        adapter: 'csv',
        warnings: [],
        rows: [{ occurred_on: '2026-12-11', description: 'Mercado fictício', amount: '-150.00', installment_number: null, installment_total: null, page: 2, metadata: {}, token: 'token-ficticio', own_transfer: null }],
      }
      mockIsLoading.value = false
    })
    wrapper = await mountSuspended(Importar)
    const vm = wrapper.vm as unknown as { selectedFile: File | null }
    vm.selectedFile = new File(['conteúdo fictício'], name, { type })
    await wrapper.find('#import-account').setValue('7')
    const clickButton = (label: string) => wrapper!.findAll('button').find((button) => button.text().includes(label))!.trigger('click')

    await clickButton('Analisar arquivo')
    expect(previewMock).toHaveBeenCalledWith(expect.any(File), 7)
    await wrapper.find('#import-account').setValue('8')
    finishPreview()
    await flushPromises()

    expect.soft(wrapper.text()).toContain('Conta de destino: Conta A')
    await clickButton('Confirmar importação')
    expect(mockConfirmImport).toHaveBeenCalledWith([expect.objectContaining({ token: 'token-ficticio' })], 7)
  })

  // UX-10: o histórico vem do log de auditoria que cada importação já grava.
  describe('importações anteriores (UX-10)', () => {
    const lot = (overrides: object) => ({ id: 1, status: 'success', created_at: '2026-12-22T12:00:00Z', record_count: 5, metadata: {}, ...overrides })

    it('mostra origem, conta e resultado de cada lote', async () => {
      mockAccounts.value = [{ id: 7, name: 'Conta corrente' }]
      mockFetchImports.mockResolvedValue([
        lot({ metadata: { source: 'itau_fatura', account_id: 7, imported: 12, duplicates: 3, errors: 1, transaction_ids: [1] } }),
      ])
      wrapper = await mountSuspended(Importar)
      await flushPromises()

      const row = wrapper.get('[data-testid="import-lot"]').text()
      expect(row).toContain('Fatura Itaú (cartão de crédito)')
      expect(row).toContain('Conta corrente')
      expect(row).toContain('22/12/2026')
      expect(row).toContain('12 importados · 3 duplicados · 1 com erro')
    })

    it('lote antigo diz que a origem não foi registrada, sem inventar contagem', async () => {
      mockFetchImports.mockResolvedValue([lot({ id: 1 }), lot({ id: 2, status: 'failure', record_count: 0 })])
      wrapper = await mountSuspended(Importar)
      await flushPromises()

      const [old, failed] = wrapper.findAll('[data-testid="import-lot"]').map((row) => row.text())
      expect(old).toContain('Origem não registrada')
      expect(old).toContain('5 linhas processadas')
      expect(failed).toContain('Falhou')
    })

    it('falha ao carregar o histórico é dita e não impede importar', async () => {
      mockFetchImports.mockRejectedValue(new Error('offline'))
      wrapper = await mountSuspended(Importar)
      await flushPromises()

      expect(wrapper.text()).toContain('Não foi possível carregar as importações anteriores')
      expect(wrapper.find('.drop-zone').exists()).toBe(true)
    })
  })
})
