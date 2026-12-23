import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import ModalEditarConta from '../ModalEditarConta.vue'
import type { Account } from '~/composables/useAccounts'

const mockUpdateAccount = vi.fn()

mockNuxtImport('useAccounts', () => () => ({ updateAccount: mockUpdateAccount }))

function account(overrides: Partial<Account> = {}): Account {
  return {
    id: 8,
    name: 'Reserva',
    institution: 'Banco Sintético',
    account_type: 'savings',
    balance: '320.50',
    opening_balance: '1500.00',
    opening_balance_on: '2026-01-01',
    currency: 'BRL',
    active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    saldo_fatura_atual: null,
    pagamento_minimo: null,
    juros_rotativo_am: null,
    juros_rotativo_aa: null,
    iof_projetado: null,
    saldo_atualizado_em: null,
    ...overrides,
  }
}

let wrapper: VueWrapper | null = null
const body = new DOMWrapper(document.body)

describe('ModalEditarConta', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUpdateAccount.mockResolvedValue(account())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('preenche e salva nome, instituição, tipo e saldo inicial, sem enviar saldo atual nem data', async () => {
    wrapper = await mountSuspended(ModalEditarConta, {
      props: { open: true, account: account() },
      attachTo: document.body,
    })

    await body.find('input[aria-label="Nome da conta"]').setValue('Reserva viagem')
    await body.find('input[aria-label="Instituição financeira"]').setValue('Banco Exemplo')
    await body.find('select[aria-label="Tipo de conta"]').setValue('digital')
    await body.find('input[aria-label="Saldo inicial da conta"]').setValue('1.850,75')
    await body.find('button.btn-p').trigger('click')

    await vi.waitFor(() => expect(mockUpdateAccount).toHaveBeenCalledWith(8, {
      name: 'Reserva viagem',
      institution: 'Banco Exemplo',
      account_type: 'digital',
      opening_balance: '1850.75',
    }))
    expect(wrapper.emitted('close')).toBeTruthy()
  })
  it('mostra o saldo atual só para leitura e avisa que o histórico muda', async () => {
    wrapper = await mountSuspended(ModalEditarConta, {
      props: { open: true, account: account() },
      attachTo: document.body,
    })
    const saldoInicial = body.get('input[aria-label="Saldo inicial da conta"]')

    expect((saldoInicial.element as HTMLInputElement).value).toBe('1500')
    expect(body.find('input[aria-label="Saldo da conta"]').exists()).toBe(false)
    expect(body.text()).toMatch(/Saldo atual.*320,50/)
    const aviso = body.get(`#${saldoInicial.attributes('aria-describedby')}`).text()
    expect(aviso).toContain('01/01/2026')
    expect(aviso).toContain('histórico')
  })

  it.each([['1500.50', '1500.50'], ['0', '0.00'], ['-99,90', '-99.90']])('envia %j como %s', async (digitado, enviado) => {
    wrapper = await mountSuspended(ModalEditarConta, {
      props: { open: true, account: account() },
      attachTo: document.body,
    })
    await body.get('input[aria-label="Saldo inicial da conta"]').setValue(digitado)
    await body.get('button.btn-p').trigger('click')

    expect(mockUpdateAccount).toHaveBeenCalledWith(8, expect.objectContaining({ opening_balance: enviado }))
  })

  it.each(['', 'abc', '1,234.56'])('recusa %j sem salvar', async (digitado) => {
    wrapper = await mountSuspended(ModalEditarConta, {
      props: { open: true, account: account() },
      attachTo: document.body,
    })
    await body.get('input[aria-label="Saldo inicial da conta"]').setValue(digitado)
    await body.get('button.btn-p').trigger('click')

    expect(mockUpdateAccount).not.toHaveBeenCalled()
    expect(body.get('[role="alert"]').text()).toBe('Informe um saldo inicial válido')
  })
})
