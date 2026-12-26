import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import RedefinirSenha from '../redefinir-senha.vue'

const confirmPasswordReset = vi.fn()
const logout = vi.fn()
const mockNavigateTo = vi.fn()
const route = { hash: '', query: {} as { token?: string } }

mockNuxtImport('useAuth', () => () => ({
  confirmPasswordReset,
  logout,
}))

mockNuxtImport('useRoute', () => () => route)

mockNuxtImport('navigateTo', () => (...args: unknown[]) => mockNavigateTo(...args))

describe('redefinir-senha.vue', () => {
  beforeEach(() => {
    confirmPasswordReset.mockReset()
    logout.mockReset()
    mockNavigateTo.mockReset()
    route.hash = '#token=valid-token'
    route.query = {}
  })

  it('shows an invalid-link message when there is no token in the URL', async () => {
    route.hash = ''
    const wrapper = await mountSuspended(RedefinirSenha)

    expect(wrapper.text()).toContain('Link inválido.')
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    expect(wrapper.get('a[href="/esqueci-senha"]').text()).toBe('Solicitar um novo link')
  })

  it('still accepts links issued with the token in the query string', async () => {
    route.hash = ''
    route.query = { token: 'old-link-token' }
    const wrapper = await mountSuspended(RedefinirSenha)
    const passwordInputs = wrapper.findAll('input[type="password"]')

    await passwordInputs[0].setValue('newpass456')
    await passwordInputs[1].setValue('newpass456')
    await wrapper.find('button.btn-p').trigger('click')

    expect(confirmPasswordReset).toHaveBeenCalledWith('old-link-token', 'newpass456', 'newpass456')
  })

  it('shows an error when the passwords do not match', async () => {
    const wrapper = await mountSuspended(RedefinirSenha)
    const passwordInputs = wrapper.findAll('input[type="password"]')

    await passwordInputs[0].setValue('newpass456')
    await passwordInputs[1].setValue('somethingelse')
    await wrapper.find('button.btn-p').trigger('click')

    expect(wrapper.text()).toContain('As senhas não conferem.')
    expect(confirmPasswordReset).not.toHaveBeenCalled()
  })

  it('confirms the reset and ends the current session on success', async () => {
    confirmPasswordReset.mockResolvedValueOnce(undefined)
    logout.mockResolvedValueOnce(undefined)
    const wrapper = await mountSuspended(RedefinirSenha)
    const passwordInputs = wrapper.findAll('input[type="password"]')

    await passwordInputs[0].setValue('newpass456')
    await passwordInputs[1].setValue('newpass456')
    await wrapper.find('button.btn-p').trigger('click')

    await vi.waitFor(() =>
      expect(confirmPasswordReset).toHaveBeenCalledWith('valid-token', 'newpass456', 'newpass456'),
    )
    expect(logout).toHaveBeenCalledOnce()
  })

  it('offers a new link when the token is invalid or expired', async () => {
    confirmPasswordReset.mockRejectedValueOnce({ statusCode: 422, data: { error: 'Link inválido ou expirado' } })
    const wrapper = await mountSuspended(RedefinirSenha)
    const passwordInputs = wrapper.findAll('input[type="password"]')

    await passwordInputs[0].setValue('newpass456')
    await passwordInputs[1].setValue('newpass456')
    await wrapper.find('button.btn-p').trigger('click')

    await vi.waitFor(() => expect(confirmPasswordReset).toHaveBeenCalled())
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[role="alert"]').text()).toBe('Link inválido ou expirado')
    expect(wrapper.get('a[href="/esqueci-senha"]').text()).toBe('Solicitar um novo link')
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    expect(logout).not.toHaveBeenCalled()
  })

  it.each([
    ['a validation error', { statusCode: 422, data: { errors: ['Senha muito curta'] } }, 'Senha muito curta'],
    ['a server error', { statusCode: 500, data: { error: 'Internal Server Error' } }, 'Não foi possível redefinir a senha. Tente novamente.'],
    ['a network failure', new Error('network error'), 'Não foi possível redefinir a senha. Tente novamente.'],
  ])('keeps the form after %s, because the link is still valid', async (_label, failure, message) => {
    confirmPasswordReset.mockRejectedValueOnce(failure)
    const wrapper = await mountSuspended(RedefinirSenha)
    const passwordInputs = wrapper.findAll('input[type="password"]')

    await passwordInputs[0].setValue('newpass456')
    await passwordInputs[1].setValue('newpass456')
    await wrapper.find('button.btn-p').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))

    expect(wrapper.get('[role="alert"]').text()).toBe(message)
    expect(wrapper.findAll('input[type="password"]')).toHaveLength(2)
    expect(wrapper.find('a[href="/esqueci-senha"]').exists()).toBe(false)
  })
})
