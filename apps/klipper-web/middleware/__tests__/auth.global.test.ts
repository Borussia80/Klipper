import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'
import guard from '../auth.global'

const mockApiFetch = vi.fn()
const mockNavigateTo = vi.fn((path: string) => `ir para ${path}`)
// Com token, para a própria inicialização do app passar pela proteção sem navegar.
const mockToken = ref<string | null>('jwt')

mockNuxtImport('useCookie', () => () => mockToken)
mockNuxtImport('useApi', () => () => ({ apiFetch: mockApiFetch, token: mockToken }))
mockNuxtImport('navigateTo', () => (path: string) => mockNavigateTo(path))

const visit = (path: string) => guard({ path } as RouteLocationNormalized, {} as RouteLocationNormalized)

// ARCH-028.
describe('auth.global', () => {
  beforeEach(() => {
    mockApiFetch.mockReset()
    mockNavigateTo.mockClear()
    mockToken.value = null
  })

  it.each(['/dashboard', '/contas/1', '/configuracoes', '/rota-nova', '/login/x'])(
    'sem sessão, %s leva ao login',
    async (path) => {
      mockApiFetch.mockRejectedValue(new Error('401'))

      expect(await visit(path)).toBe('ir para /login')
      expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/auth/refresh', { method: 'POST' })
      expect(mockToken.value).toBeNull()
    },
  )

  it('com o token vencido, renova a sessão e segue para a página pedida', async () => {
    mockApiFetch.mockResolvedValue({ token: 'jwt-novo' })

    expect(await visit('/contas')).toBeUndefined()
    expect(mockToken.value).toBe('jwt-novo')
  })

  it.each(['/login', '/onboarding', '/esqueci-senha', '/redefinir-senha'])(
    '%s abre sem sessão e sem chamar a API',
    async (path) => {
      expect(await visit(path)).toBeUndefined()
      expect(mockApiFetch).not.toHaveBeenCalled()
    },
  )

  it('com sessão, a página abre direto e o login leva ao painel', async () => {
    mockToken.value = 'jwt'

    expect(await visit('/contas')).toBeUndefined()
    expect(await visit('/login')).toBe('ir para /dashboard')
    expect(mockApiFetch).not.toHaveBeenCalled()
  })
})
