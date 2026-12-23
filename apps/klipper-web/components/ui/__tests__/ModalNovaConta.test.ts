/**
 * ModalNovaConta.vue — UR-5. O item "Novo cartão" da sidebar abre este mesmo
 * modal (cartão mora em accounts), então o tipo precisa chegar escolhido; sem
 * isso o usuário pede cartão e recebe um formulário de conta corrente.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { ref } from 'vue'
import { DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import ModalNovaConta from '../ModalNovaConta.vue'

// BaseModal renderiza através de <Teleport to="body">: a consulta vai no body,
// mesmo padrão de ModalNovaCategoria.test.ts.
const body = new DOMWrapper(document.body)
let wrapper: VueWrapper | null = null

const createAccount = vi.fn()

mockNuxtImport('useAccounts', () => () => ({
  accounts: ref([]),
  createAccount,
}))

mockNuxtImport('useToast', () => () => ({
  addToast: vi.fn(),
}))

describe('ModalNovaConta.vue — tipo pré-escolhido', () => {
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('deixa Adicionar conta no rodapé fixo, ao alcance do polegar (UXR-07)', async () => {
    wrapper = await mountSuspended(ModalNovaConta, {
      props: { open: true, presetTipo: null },
      attachTo: document.body,
    })

    expect(body.get('.drawer-footer').text()).toContain('Adicionar conta')
    expect(body.get('.drawer-body').text()).not.toContain('Adicionar conta')
  })

  it('abre em cartão de crédito quando veio do item Novo cartão', async () => {
    wrapper = await mountSuspended(ModalNovaConta, {
      props: { open: false, presetTipo: 'cartao' },
      attachTo: document.body,
    })

    await wrapper.setProps({ open: true })

    expect((body.get('select[aria-label="Tipo de conta"]').element as HTMLSelectElement).value).toBe('cartao')
  })

  it('abre em conta corrente quando veio de Nova conta', async () => {
    wrapper = await mountSuspended(ModalNovaConta, {
      props: { open: false, presetTipo: null },
      attachTo: document.body,
    })

    await wrapper.setProps({ open: true })

    expect((body.get('select[aria-label="Tipo de conta"]').element as HTMLSelectElement).value).toBe('corrente')
  })
})

describe('ModalNovaConta.vue — saldo inicial', () => {
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    createAccount.mockClear()
  })

  async function submitWith(saldo: string) {
    wrapper = await mountSuspended(ModalNovaConta, {
      props: { open: true, presetTipo: null },
      attachTo: document.body,
    })
    await body.get('input[aria-label^="Identificador da conta"]').setValue('0000')
    await body.get('input[placeholder*="Nubank"], input[aria-label*="nstituição"]').setValue('Banco Fictício')
    await body.get('input[aria-label="Saldo inicial da conta"]').setValue(saldo)
    await body.get('.drawer-footer button').trigger('click')
  }

  it.each([
    ['', '0'],
    ['0', '0.00'],
    ['1500,50', '1500.50'],
    ['1.500,50', '1500.50'],
    ['1500.50', '1500.50'],
    ['99.90', '99.90'],
    ['1.500', '1500.00'],
    ['1.234.567,89', '1234567.89'],
    ['-1.500,50', '-1500.50'],
    ['-99.90', '-99.90'],
  ])('envia %j como %s', async (saldo, esperado) => {
    await submitWith(saldo)

    expect(createAccount).toHaveBeenCalledWith(expect.objectContaining({ opening_balance: esperado }))
  })

  it.each(['abc', '1,234.56', '1.234.56', '1500.505', '1e3'])('recusa %j sem criar a conta', async (saldo) => {
    await submitWith(saldo)

    expect(createAccount).not.toHaveBeenCalled()
    expect(body.text()).toContain('Informe um saldo inicial válido')
  })
})
