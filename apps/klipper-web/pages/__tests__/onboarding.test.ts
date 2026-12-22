/**
 * Onboarding tests — UX-1: só oferece como "conectável" banco com adapter de
 * import real (app/services/pdf_adapters/registry.rb), e os badges usam o
 * componente UiBankIcon (ícone real do banco) em vez de letra hardcoded.
 */
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Onboarding from '../onboarding.vue'
import BankIcon from '../../components/ui/BankIcon.vue'

const { mockCompleteOnboarding, mockNavigateTo } = vi.hoisted(() => ({
  mockCompleteOnboarding: vi.fn(),
  mockNavigateTo: vi.fn(),
}))

mockNuxtImport('useOnboarding', () => () => ({
  completeOnboarding: mockCompleteOnboarding,
}))

mockNuxtImport('navigateTo', () => mockNavigateTo)

mockNuxtImport('useToast', () => () => ({
  addToast: vi.fn(),
}))

describe('onboarding.vue — step 1 (conectar banco)', () => {
  it('lists only banks with a real import adapter', async () => {
    const wrapper = await mountSuspended(Onboarding)

    const cards = wrapper.findAll('.bank-card')
    const names = cards.map((c) => c.text())

    expect(names).toHaveLength(3)
    expect(names.some((n) => n.includes('Nubank'))).toBe(true)
    expect(names.some((n) => n.includes('Itaú'))).toBe(true)
    expect(names.some((n) => n.includes('BTG'))).toBe(true)

    // Bancos sem adapter (registry.rb só tem Itau/Nubank/BTG) não aparecem mais.
    expect(names.some((n) => n.includes('Bradesco'))).toBe(false)
    expect(names.some((n) => n.includes('Santander'))).toBe(false)
    expect(names.some((n) => n.includes('C6'))).toBe(false)
  })

  it('renders bank badges via UiBankIcon instead of a hardcoded letter', async () => {
    const wrapper = await mountSuspended(Onboarding)

    const cards = wrapper.findAll('.bank-card')
    expect(cards).toHaveLength(3)
    cards.forEach((card) => {
      expect(card.findComponent(BankIcon).exists()).toBe(true)
    })
  })
})

// UX-07 da auditoria de 20/12/2026: o onboarding prometia conexão bancária e
// importação da B3, que não existem. O caminho real é conta manual por banco
// escolhido e o importador de PDF/CSV.
describe('onboarding.vue — promessas fiéis ao que existe (UX-07)', () => {
  beforeEach(() => {
    mockCompleteOnboarding.mockReset().mockResolvedValue(undefined)
    mockNavigateTo.mockReset()
  })

  async function goToStep(wrapper: VueWrapper, step: number) {
    for (let i = 1; i < step; i++) {
      await wrapper.findAll('button').find((b) => b.text().includes('Continuar'))!.trigger('click')
    }
  }

  it.each([1, 2])('o passo %i não promete integração inexistente nem mostra botão desativado', async (step) => {
    const wrapper = await mountSuspended(Onboarding)
    await goToStep(wrapper, step)
    const text = wrapper.text()

    for (const promise of ['Conecte sua conta bancária', 'Klipper lê os dados', 'B3', 'corretora', 'em breve']) {
      expect(text.toLowerCase(), `não deveria prometer "${promise}"`).not.toContain(promise.toLowerCase())
    }
    expect(wrapper.findAll('button[disabled]'), 'nenhum caminho de mentira').toHaveLength(0)
  })

  it('o passo 1 explica que cada banco escolhido vira uma conta manual', async () => {
    const wrapper = await mountSuspended(Onboarding)

    expect(wrapper.text()).toContain('conta manual')
  })

  it('"Importar extrato" cria as contas escolhidas e leva ao importador', async () => {
    const wrapper = await mountSuspended(Onboarding)
    await wrapper.findAll('.bank-card')[0].trigger('click')

    await wrapper.findAll('button').find((b) => b.text().includes('Importar extrato'))!.trigger('click')
    await flushPromises()

    expect(mockCompleteOnboarding).toHaveBeenCalledWith(expect.objectContaining({ bankNames: ['Nubank'] }))
    expect(mockNavigateTo).toHaveBeenCalledWith('/importar')
  })

  it('"Cadastrar investimentos" conclui e leva à tela de investimentos', async () => {
    const wrapper = await mountSuspended(Onboarding)
    await goToStep(wrapper, 2)

    await wrapper.findAll('button').find((b) => b.text().includes('Cadastrar investimentos'))!.trigger('click')
    await flushPromises()

    expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1)
    expect(mockNavigateTo).toHaveBeenCalledWith('/investimentos')
  })

  it('concluir pelo fim continua levando ao painel', async () => {
    const wrapper = await mountSuspended(Onboarding)
    await goToStep(wrapper, 3)

    await wrapper.findAll('button').find((b) => b.text().includes('Começar a usar'))!.trigger('click')
    await flushPromises()

    expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard')
  })
})
