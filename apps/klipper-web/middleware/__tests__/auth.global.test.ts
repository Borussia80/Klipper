import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized, RouteLocationNormalizedLoaded } from 'vue-router'
import guard from '../auth.global'

const mockApiFetch = vi.fn()
const mockNavigateTo = vi.fn((path: string) => `ir para ${path}`)
// Com token, para a própria inicialização do app passar pela proteção sem navegar.
const mockToken = ref<string | null>('jwt')

mockNuxtImport('useCookie', () => () => mockToken)
mockNuxtImport('useApi', () => () => ({ apiFetch: mockApiFetch, token: mockToken }))
mockNuxtImport('navigateTo', () => (path: string) => mockNavigateTo(path))

const visit = (path: string) =>
  guard({ path, fullPath: path } as RouteLocationNormalized, {} as RouteLocationNormalized)

const refused = Object.assign(new Error('401'), { statusCode: 401 })
const refreshCall = ['/api/v1/auth/refresh', { method: 'POST', signal: expect.any(AbortSignal) }]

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
      mockApiFetch.mockRejectedValue(refused)

      expect(await visit(path)).toBe('ir para /login')
      expect(mockApiFetch).toHaveBeenCalledWith(...refreshCall)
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

  it('servidor fora do ar não libera página protegida', async () => {
    mockApiFetch.mockRejectedValue(new Error('sem resposta'))

    expect(await visit('/dashboard')).toBe('ir para /login')
    expect(mockToken.value).toBeNull()
  })

  // A API dorme depois de 15 minutos sem uso e leva cerca de um minuto para
  // voltar. Enquanto esta proteção não responde, o Nuxt não monta nada.
  describe('abertura do app com a API dormindo', () => {
    let nuxtApp: ReturnType<typeof useNuxtApp>
    let wasHydrating: boolean | undefined
    let currentRoute: RouteLocationNormalizedLoaded
    let answer: { resolve: (data: { token: string }) => void; reject: (reason: unknown) => void }

    beforeEach(() => {
      vi.useFakeTimers()
      nuxtApp = useNuxtApp()
      wasHydrating = nuxtApp.isHydrating
      nuxtApp.isHydrating = true
      currentRoute = useRouter().currentRoute.value
      mockApiFetch.mockReturnValue(
        new Promise((resolve, reject) => {
          answer = { resolve, reject }
        }),
      )
    })

    afterEach(() => {
      nuxtApp.isHydrating = wasHydrating
      useRouter().currentRoute.value = currentRoute
      vi.useRealTimers()
    })

    const showPage = (path: string) => {
      useRouter().currentRoute.value = { ...currentRoute, path }
    }

    const openWhileAsleep = async (path: string) => {
      const result = visit(path)
      await vi.advanceTimersByTimeAsync(1_500)
      return result
    }

    it('mostra o login sem esperar a API, e nunca a página protegida', async () => {
      expect(await openWhileAsleep('/contas')).toBe('ir para /login')
      expect(mockToken.value).toBeNull()
    })

    it('com sessão válida, leva à página pedida quando a API acorda', async () => {
      showPage('/login')
      await openWhileAsleep('/contas')
      mockNavigateTo.mockClear()

      answer.resolve({ token: 'jwt-novo' })
      await vi.advanceTimersByTimeAsync(0)

      expect(mockToken.value).toBe('jwt-novo')
      expect(mockNavigateTo).toHaveBeenCalledWith('/contas')
    })

    it('com a sessão recusada, continua no login e sem token', async () => {
      showPage('/login')
      await openWhileAsleep('/contas')
      mockNavigateTo.mockClear()

      answer.reject(refused)
      await vi.advanceTimersByTimeAsync(0)

      expect(mockToken.value).toBeNull()
      expect(mockNavigateTo).not.toHaveBeenCalled()
    })

    it('não tira a pessoa da recuperação de senha', async () => {
      await openWhileAsleep('/contas')
      showPage('/esqueci-senha')
      mockNavigateTo.mockClear()

      answer.resolve({ token: 'jwt-novo' })
      await vi.advanceTimersByTimeAsync(0)

      expect(mockNavigateTo).not.toHaveBeenCalled()
    })

    it('com o app já aberto, espera na página atual em vez de ir ao login', async () => {
      nuxtApp.isHydrating = false
      const result = visit('/contas')
      await vi.advanceTimersByTimeAsync(10_000)
      expect(mockNavigateTo).not.toHaveBeenCalled()

      answer.resolve({ token: 'jwt-novo' })
      expect(await result).toBeUndefined()
    })
  })
})
