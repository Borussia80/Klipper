import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import EsqueciSenha from '../esqueci-senha.vue'

const requestPasswordReset = vi.fn()
const logout = vi.fn()

mockNuxtImport('useAuth', () => () => ({
  requestPasswordReset,
  logout,
}))

describe('esqueci-senha.vue', () => {
  beforeEach(() => {
    requestPasswordReset.mockReset()
    logout.mockReset()
  })

  it('shows the generic success message after submitting an e-mail', async () => {
    requestPasswordReset.mockResolvedValueOnce(undefined)
    const wrapper = await mountSuspended(EsqueciSenha)

    await wrapper.find('input[type="email"]').setValue('roberto@example.com')
    await wrapper.find('button.btn-p').trigger('click')
    await vi.waitFor(() => expect(requestPasswordReset).toHaveBeenCalledWith('roberto@example.com'))
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Se o e-mail existir, enviaremos um link de redefinição.')
  })

  it('shows an error message when the request fails', async () => {
    requestPasswordReset.mockRejectedValueOnce(new Error('network error'))
    const wrapper = await mountSuspended(EsqueciSenha)

    await wrapper.find('input[type="email"]').setValue('roberto@example.com')
    await wrapper.find('button.btn-p').trigger('click')
    await vi.waitFor(() => expect(requestPasswordReset).toHaveBeenCalled())
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Não foi possível processar o pedido.')
  })

  it('returns to login without ending the current session', async () => {
    const wrapper = await mountSuspended(EsqueciSenha)

    const link = wrapper.get('a[href="/login"]')
    expect(link.text()).toBe('Voltar para o login')
    await link.trigger('click')

    expect(logout).not.toHaveBeenCalled()
  })
})
