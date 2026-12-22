import { describe, it, expect, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import AccountHistory from '../contas/[id].vue'

const fetchBalanceHistory = vi.fn()
const accounts = ref<{ id: number; name: string }[]>([])
mockNuxtImport('useAccounts', () => () => ({ accounts, fetchBalanceHistory }))
mockNuxtImport('useRoute', () => () => ({ params: { id: '1' } }))

const history = {
  account: { id: 1, name: 'Conta Teste' },
  opening_balance: '100.0', closing_balance: '110.0', entries: [],
}

describe('histórico paginado', () => {
  it('preserva o nome depois de recarregar um período com erro', async () => {
    fetchBalanceHistory.mockResolvedValueOnce(history).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await mountSuspended(AccountHistory)
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Conta Teste')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Conta Teste')
    expect(wrapper.get('[role="alert"]').text()).toContain('Não foi possível')
    wrapper.unmount()
  })

  it('compara a próxima página vazia anterior ao saldo inicial, não a undefined', async () => {
    fetchBalanceHistory.mockResolvedValueOnce({ ...history, next_cursor: 'next' })
      .mockResolvedValueOnce({ ...history, page_opening_balance: '100.0', next_cursor: null,
        entries: [{ id: 2, description: 'Movimento', occurred_on: '2026-10-01', delta: '10.0', balance: '110.0' }] })
    const wrapper = await mountSuspended(AccountHistory)
    await flushPromises()
    await wrapper.findAll('button').find(button => button.text().includes('Carregar mais movimentos'))!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('.history-list').text()).toContain('Movimento')
    wrapper.unmount()
  })

  // UX-11: datas em pt-BR e um jeito claro de tentar de novo.
  it('mostra a data do movimento em pt-BR, com ano', async () => {
    fetchBalanceHistory.mockResolvedValueOnce({ ...history,
      entries: [{ id: 3, description: 'Aluguel', occurred_on: '2026-10-05', delta: '-10.0', balance: '90.0' }] })
    const wrapper = await mountSuspended(AccountHistory)
    await flushPromises()

    const list = wrapper.get('.history-list').text()
    expect(list).toContain('05/10/2026')
    expect(list).not.toContain('2026-10-05')
    wrapper.unmount()
  })

  it('no erro, oferece "Tentar novamente" e recarrega o mesmo período', async () => {
    fetchBalanceHistory.mockReset()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(history)
    const wrapper = await mountSuspended(AccountHistory)
    await flushPromises()

    const retry = wrapper.findAll('button').find((button) => button.text().includes('Tentar novamente'))
    expect(retry, 'o erro precisa de uma ação para tentar de novo').toBeDefined()
    await retry!.trigger('click')
    await flushPromises()

    expect(fetchBalanceHistory).toHaveBeenCalledTimes(2)
    expect(fetchBalanceHistory.mock.calls[1].slice(0, 3)).toEqual(fetchBalanceHistory.mock.calls[0].slice(0, 3))
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Saldo inicial')
    wrapper.unmount()
  })
})
