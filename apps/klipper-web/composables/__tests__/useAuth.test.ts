/**
 * useAuth tests — login/signUp/logout state transitions and API calls.
 *
 * We mock `useApi` and `navigateTo` via mockNuxtImport so the composable
 * never makes real HTTP calls or real navigation.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

const mockApiFetch = vi.fn()
const mockNavigateTo = vi.fn()
const mockToken = ref<string | null>(null)

mockNuxtImport('useApi', () => () => ({
  apiFetch: mockApiFetch,
  token: mockToken,
}))

mockNuxtImport('navigateTo', () => (...args: unknown[]) => mockNavigateTo(...args))

describe('useAuth', () => {
  beforeEach(() => {
    mockApiFetch.mockReset()
    forgetInFlight()
    mockNavigateTo.mockReset()
    mockToken.value = null
    useAuth().user.value = null
  })

  describe('login', () => {
    it('stores the token and user, then reloads the app at /dashboard', async () => {
      mockApiFetch.mockResolvedValue({
        token: 'jwt-token',
        user: { id: 1, email: 'user@example.com', name: 'User' },
      })
      const { login, user } = useAuth()

      await login('user@example.com', 'senha1234')

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/auth/sign_in', {
        method: 'POST',
        body: { email: 'user@example.com', password: 'senha1234' },
        timeout: 75_000,
      })
      expect(mockToken.value).toBe('jwt-token')
      expect(user.value).toEqual({ id: 1, email: 'user@example.com', name: 'User' })
      expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard', { external: true })
    })

    it('propagates errors without touching state', async () => {
      mockApiFetch.mockRejectedValue({ data: { error: 'E-mail ou senha inválidos' } })
      const { login, user } = useAuth()

      await expect(login('user@example.com', 'wrong')).rejects.toBeTruthy()
      expect(user.value).toBeNull()
      expect(mockNavigateTo).not.toHaveBeenCalled()
    })
  })

  describe('restoreSession', () => {
    it('guarda o token renovado', async () => {
      mockApiFetch.mockResolvedValue({ token: 'jwt-renovado' })

      await useAuth().restoreSession()

      expect(mockToken.value).toBe('jwt-renovado')
    })

    it('desiste depois de 75 segundos sem resposta', async () => {
      vi.useFakeTimers()
      mockApiFetch.mockReturnValue(new Promise(() => {}))
      void useAuth().restoreSession()
      const { signal } = mockApiFetch.mock.calls[0]![1] as { signal: AbortSignal }

      await vi.advanceTimersByTimeAsync(74_000)
      expect(signal.aborted).toBe(false)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(signal.aborted).toBe(true)
      vi.useRealTimers()
    })

    // As duas respostas gravam o cookie de sessão: a renovação de quem usava o
    // aparelho, chegando depois, trocaria a sessão de quem acabou de entrar.
    it('é cancelada quando alguém entra com e-mail e senha', async () => {
      vi.useFakeTimers()
      mockApiFetch.mockReturnValueOnce(new Promise(() => {}))
      const { restoreSession, login } = useAuth()
      void restoreSession()
      const { signal } = mockApiFetch.mock.calls[0]![1] as { signal: AbortSignal }
      expect(signal.aborted).toBe(false)

      mockApiFetch.mockImplementationOnce(async () => {
        expect(signal.aborted).toBe(true)
        return { token: 'jwt-token', user: { id: 2, email: 'outra@example.com', name: null } }
      })
      await login('outra@example.com', 'senha1234')

      expect(mockToken.value).toBe('jwt-token')
      vi.useRealTimers()
    })
  })

  describe('confirmPasswordReset', () => {
    it('sends the reset token in the body, never in the URL', async () => {
      mockApiFetch.mockResolvedValue(undefined)

      await useAuth().confirmPasswordReset('token-ficticio', 'senha1234', 'senha1234')

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/password_resets', {
        method: 'PATCH',
        body: { token: 'token-ficticio', password: 'senha1234', password_confirmation: 'senha1234' },
      })
    })
  })

  describe('signUp', () => {
    it('creates the account without storing a session or navigating', async () => {
      mockApiFetch.mockResolvedValue({
        user: { id: 2, email: 'new@example.com', name: 'Novo' },
      })
      const { signUp, user } = useAuth()

      const response = await signUp('new@example.com', 'senha1234', 'Novo')

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/auth/sign_up', {
        method: 'POST',
        body: { email: 'new@example.com', password: 'senha1234', name: 'Novo' },
        timeout: 75_000,
      })
      expect(response).toEqual({ user: { id: 2, email: 'new@example.com', name: 'Novo' } })
      expect(mockToken.value).toBeNull()
      expect(user.value).toBeNull()
      expect(mockNavigateTo).not.toHaveBeenCalled()
    })

    it('propagates validation errors without creating a session', async () => {
      mockApiFetch.mockRejectedValue({ data: { errors: ['E-mail já está em uso'] } })
      const { signUp, user } = useAuth()

      await expect(signUp('taken@example.com', 'senha1234')).rejects.toBeTruthy()
      expect(user.value).toBeNull()
      expect(mockToken.value).toBeNull()
      expect(mockNavigateTo).not.toHaveBeenCalled()
    })
  })

  describe('logout', () => {
    it('esquece buscas em voo para o próximo usuário não receber dados do anterior', async () => {
      mockApiFetch.mockResolvedValue({ message: 'Sessão encerrada' })
      singleFlight('accounts', () => new Promise(() => {}))

      await useAuth().logout()

      const fresh = vi.fn().mockResolvedValue('conta do novo usuário')
      expect(await singleFlight('accounts', fresh)).toBe('conta do novo usuário')
    })

    it('calls the backend logout endpoint, clears token and user, then reloads the app at /login', async () => {
      mockApiFetch.mockResolvedValue({ message: 'Sessão encerrada' })
      mockToken.value = 'jwt-token'
      const { logout, user } = useAuth()
      user.value = { id: 1, email: 'user@example.com', name: 'User' }

      await logout()

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/users/logout', { method: 'POST' })
      expect(mockToken.value).toBeNull()
      expect(user.value).toBeNull()
      expect(mockNavigateTo).toHaveBeenCalledWith('/login', { external: true })
    })

    it('clears local session even when the backend call fails', async () => {
      mockApiFetch.mockRejectedValue({ data: { error: 'Não autorizado' } })
      mockToken.value = 'jwt-token'
      const { logout, user } = useAuth()
      user.value = { id: 1, email: 'user@example.com', name: 'User' }

      await logout()

      expect(mockToken.value).toBeNull()
      expect(user.value).toBeNull()
      expect(mockNavigateTo).toHaveBeenCalledWith('/login', { external: true })
    })
  })

  describe('fetchCurrentUser', () => {
    it('populates user from GET /api/v1/users/me', async () => {
      mockApiFetch.mockResolvedValue({ id: 3, email: 'saved@example.com', name: 'Saved' })
      const { fetchCurrentUser, user } = useAuth()

      await fetchCurrentUser()

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/users/me')
      expect(user.value).toEqual({ id: 3, email: 'saved@example.com', name: 'Saved' })
    })

    it('propagates errors without swallowing them (caller decides how to handle)', async () => {
      mockApiFetch.mockRejectedValue({ data: { error: 'Não autorizado' } })
      const { fetchCurrentUser, user } = useAuth()

      await expect(fetchCurrentUser()).rejects.toBeTruthy()
      expect(user.value).toBeNull()
    })
  })

  describe('updateProfile', () => {
    it('PATCHes /users/me and replaces the cached user with the saved profile', async () => {
      const saved = { id: 3, email: 'novo@example.com', name: 'Novo Nome', own_names: ['Nome alternativo'], own_cpf_mask: '123.456' }
      mockApiFetch.mockResolvedValue(saved)
      const { updateProfile, user } = useAuth()

      await updateProfile({ name: 'Novo Nome', email: 'novo@example.com', own_names: ['Nome alternativo'], own_cpf_mask: '123.456' })

      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/users/me', {
        method: 'PATCH',
        body: { name: 'Novo Nome', email: 'novo@example.com', own_names: ['Nome alternativo'], own_cpf_mask: '123.456' },
      })
      expect(user.value).toEqual(saved)
    })
  })

  describe('isAuthenticated', () => {
    it('is false without a token and true once one is set', () => {
      const { isAuthenticated } = useAuth()
      expect(isAuthenticated.value).toBe(false)

      mockToken.value = 'jwt-token'
      expect(isAuthenticated.value).toBe(true)
    })
  })
})
