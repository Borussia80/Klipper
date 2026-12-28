/**
 * useApi tests — SEC-1: o access token dura 15 minutos, então um 401 quase
 * sempre significa "expirou". O cliente renova pelo refresh HttpOnly e repete
 * a chamada sem o usuário perceber; só desloga quando o refresh é recusado.
 *
 * Capturamos a função devolvida por `$fetch.create` para simular as respostas
 * da rede, já que um 401 real exigiria camada HTTP viva.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

const mockAddToast = vi.fn()
const mockNavigateTo = vi.fn()
const mockToken = ref<string | null>(null)
const mockTrack = vi.fn(<T>(call: () => Promise<T>) => call())

mockNuxtImport('useToast', () => () => ({ addToast: mockAddToast }))
mockNuxtImport('navigateTo', () => (...args: unknown[]) => mockNavigateTo(...args))
mockNuxtImport('useCookie', () => () => mockToken)
mockNuxtImport('useServerWaking', () => () => ({ track: mockTrack }))

function unauthorizedError() {
  return Object.assign(new Error('Unauthorized'), {
    response: { status: 401 },
    statusCode: 401,
  })
}

describe('useApi', () => {
  let capturedConfig: {
    retry?: number
    retryStatusCodes?: number[]
    retryDelay?: (ctx: { options: { retry?: number } }) => number
    timeout?: number
    onRequest?: (ctx: { options: { headers: Headers } }) => void
  }
  let mockRawFetch: ReturnType<typeof vi.fn> & { raw: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    mockAddToast.mockReset()
    mockNavigateTo.mockReset()
    mockTrack.mockClear()
    forgetInFlight()
    mockToken.value = null
    mockRawFetch = Object.assign(vi.fn(), { raw: vi.fn() })

    vi.stubGlobal('$fetch', {
      create: vi.fn((config: typeof capturedConfig) => {
        capturedConfig = config
        return mockRawFetch
      }),
    })
  })

  it('renews the token and replays the request when the access token expired', async () => {
    mockToken.value = 'jwt-expirado'
    mockRawFetch
      .mockRejectedValueOnce(unauthorizedError())
      .mockResolvedValueOnce({ token: 'jwt-novo' })
      .mockResolvedValueOnce([{ id: 1 }])

    const { apiFetch } = useApi()
    const data = await apiFetch('/api/v1/transactions')

    expect(data).toEqual([{ id: 1 }])
    expect(mockToken.value).toBe('jwt-novo')
    expect(mockRawFetch).toHaveBeenNthCalledWith(2, '/api/v1/auth/refresh', { method: 'POST', retry: 0 })
    expect(mockNavigateTo).not.toHaveBeenCalled()
    expect(mockAddToast).not.toHaveBeenCalled()
  })

  it('shows a session-expired toast and redirects to /login when the refresh is refused', async () => {
    mockToken.value = 'jwt-expirado'
    mockRawFetch.mockRejectedValue(unauthorizedError())

    const { apiFetch } = useApi()
    await expect(apiFetch('/api/v1/transactions')).rejects.toThrow()

    expect(mockToken.value).toBeNull()
    expect(mockAddToast).toHaveBeenCalledWith('Sua sessão expirou. Faça login novamente.', 'warn')
    expect(mockNavigateTo).toHaveBeenCalledWith('/login')
  })

  it('redirects to /login without a toast when there was no token', async () => {
    mockToken.value = null
    mockRawFetch.mockRejectedValue(unauthorizedError())

    const { apiFetch } = useApi()
    await expect(apiFetch('/api/v1/transactions')).rejects.toThrow()

    expect(mockAddToast).not.toHaveBeenCalled()
    expect(mockNavigateTo).toHaveBeenCalledWith('/login')
  })

  it('renews the token and replays a raw request too', async () => {
    mockToken.value = 'jwt-expirado'
    const page = { _data: [{ id: 1 }], headers: new Headers() }
    mockRawFetch.raw
      .mockRejectedValueOnce(unauthorizedError())
      .mockResolvedValueOnce(page)
    mockRawFetch.mockResolvedValueOnce({ token: 'jwt-novo' })

    const { apiFetch } = useApi()
    const res = await apiFetch.raw('/api/v1/transactions')

    expect(res).toBe(page)
    expect(mockToken.value).toBe('jwt-novo')
    expect(mockNavigateTo).not.toHaveBeenCalled()
  })

  it('never tries to refresh the refresh call itself', async () => {
    mockToken.value = 'jwt-expirado'
    mockRawFetch.mockRejectedValue(unauthorizedError())

    const { apiFetch } = useApi()
    await expect(apiFetch('/api/v1/auth/refresh', { method: 'POST' })).rejects.toThrow()

    expect(mockRawFetch).toHaveBeenCalledTimes(1)
  })

  it('does nothing special for non-401 errors', async () => {
    mockToken.value = 'jwt-token'
    mockRawFetch.mockRejectedValue(
      Object.assign(new Error('Server error'), { response: { status: 500 }, statusCode: 500 })
    )

    const { apiFetch } = useApi()
    await expect(apiFetch('/api/v1/transactions')).rejects.toThrow()

    expect(mockRawFetch).toHaveBeenCalledTimes(1)
    expect(mockAddToast).not.toHaveBeenCalled()
    expect(mockNavigateTo).not.toHaveBeenCalled()
    expect(mockToken.value).toBe('jwt-token')
  })

  it('conta a espera do aviso de servidor acordando, inclusive no raw', async () => {
    mockRawFetch.mockResolvedValueOnce([{ id: 1 }])
    mockRawFetch.raw.mockResolvedValueOnce({ _data: [], headers: new Headers() })

    const { apiFetch } = useApi()
    await apiFetch('/api/v1/transactions')
    await apiFetch.raw('/api/v1/transactions')

    expect(mockTrack).toHaveBeenCalledTimes(2)
  })

  // A espera é uma só do ponto de vista de quem olha a tela: renovar o token
  // no meio não pode apagar e reacender o aviso.
  it('conta uma espera só quando o 401 dispara renovação e repetição', async () => {
    mockToken.value = 'jwt-expirado'
    mockRawFetch
      .mockRejectedValueOnce(unauthorizedError())
      .mockResolvedValueOnce({ token: 'jwt-novo' })
      .mockResolvedValueOnce([{ id: 1 }])

    const { apiFetch } = useApi()
    await apiFetch('/api/v1/transactions')

    expect(mockTrack).toHaveBeenCalledTimes(1)
  })

  // PERF-05 da auditoria de 20/12/2026: uma rajada de 401 depois de a sessão
  // expirar disparava um refresh por chamada.
  describe('rajada de 401', () => {
    function routeByPath(refresh: () => Promise<unknown>) {
      const expired = new Set<string>()
      mockRawFetch.mockImplementation((path: string) => {
        if (path === '/api/v1/auth/refresh') return refresh()
        if (!expired.has(path)) {
          expired.add(path)
          return Promise.reject(unauthorizedError())
        }
        return Promise.resolve({ path })
      })
    }
    const paths = Array.from({ length: 10 }, (_, i) => `/api/v1/recurso-${i}`)

    it('dez chamadas com 401 simultâneo fazem um refresh só e todas são repetidas', async () => {
      mockToken.value = 'jwt-expirado'
      const refresh = vi.fn(async () => ({ token: 'jwt-novo' }))
      routeByPath(refresh)

      const { apiFetch } = useApi()
      const results = await Promise.all(paths.map((p) => apiFetch(p)))

      expect(refresh, 'a renovação deveria ser compartilhada').toHaveBeenCalledTimes(1)
      expect(results).toEqual(paths.map((path) => ({ path })))
      expect(mockToken.value).toBe('jwt-novo')
    })

    it('com o refresh recusado, encerra a sessão uma vez só', async () => {
      mockToken.value = 'jwt-expirado'
      const refresh = vi.fn(async () => {
        throw unauthorizedError()
      })
      routeByPath(refresh)

      const { apiFetch } = useApi()
      const outcomes = await Promise.allSettled(paths.map((p) => apiFetch(p)))

      expect(outcomes.every((o) => o.status === 'rejected')).toBe(true)
      expect(refresh).toHaveBeenCalledTimes(1)
      expect(mockNavigateTo, 'o logout deveria acontecer uma vez').toHaveBeenCalledTimes(1)
      expect(mockAddToast).toHaveBeenCalledTimes(1)
      expect(mockToken.value).toBeNull()
    })

    it('ao encerrar a sessão, nenhuma busca em voo é reaproveitada pelo próximo login', async () => {
      mockToken.value = 'jwt-expirado'
      routeByPath(async () => {
        throw unauthorizedError()
      })
      singleFlight('accounts', () => new Promise(() => {}))

      const { apiFetch } = useApi()
      await expect(apiFetch('/api/v1/transactions')).rejects.toThrow()

      const fresh = vi.fn().mockResolvedValue('conta do novo usuário')
      expect(await singleFlight('accounts', fresh)).toBe('conta do novo usuário')
    })

    it('falha transitória no refresh preserva a sessão', async () => {
      mockToken.value = 'jwt-expirado'
      const refresh = vi.fn(async () => {
        throw Object.assign(new Error('Service Unavailable'), {
          response: { status: 503 },
          statusCode: 503,
        })
      })
      routeByPath(refresh)

      const { apiFetch } = useApi()
      await expect(apiFetch('/api/v1/transactions')).rejects.toThrow()

      expect(mockNavigateTo, 'erro de rede não é sessão recusada').not.toHaveBeenCalled()
      expect(mockToken.value).toBe('jwt-expirado')
    })
  })

  describe('retry', () => {
    it.each(['POST', 'PATCH', 'PUT', 'DELETE'] as const)(
      'não repete %s em 502/503/504: a mutação pode ter sido aplicada',
      async (method) => {
        mockRawFetch.mockResolvedValueOnce({})

        const { apiFetch } = useApi()
        await apiFetch('/api/v1/transactions/1', { method })

        expect(mockRawFetch).toHaveBeenCalledWith(
          '/api/v1/transactions/1',
          expect.objectContaining({ method, retry: 0 }),
        )
      },
    )

    it('mantém o retry configurado nas leituras', async () => {
      mockRawFetch.mockResolvedValueOnce([])

      const { apiFetch } = useApi()
      await apiFetch('/api/v1/transactions')

      const options = mockRawFetch.mock.calls[0][1] as { retry?: number } | undefined
      expect(options?.retry, 'leitura não deve sobrescrever o retry do cliente').toBeUndefined()
      expect(capturedConfig.retry, 'o cliente deve repetir leituras em 502/503/504').toBe(2)
    })

    it('o refresh também não é repetido automaticamente', async () => {
      mockToken.value = 'jwt-expirado'
      mockRawFetch
        .mockRejectedValueOnce(unauthorizedError())
        .mockResolvedValueOnce({ token: 'jwt-novo' })
        .mockResolvedValueOnce([])

      const { apiFetch } = useApi()
      await apiFetch('/api/v1/transactions')

      expect(mockRawFetch).toHaveBeenNthCalledWith(2, '/api/v1/auth/refresh', { method: 'POST', retry: 0 })
    })
  })

  // Duas abas do mesmo navegador dividem os cookies: se outra pessoa entrou na
  // outra aba, repetir aqui gravaria na conta dela o que foi digitado por outra.
  it('não envia a chamada com o token de outro usuário', () => {
    const tokenOf = (id: number) => `x.${btoa(JSON.stringify({ user_id: id }))}.x`
    useApi()
    const send = () => {
      const options = { headers: new Headers() }
      capturedConfig.onRequest!({ options })
      return options.headers.get('Authorization')
    }

    mockToken.value = tokenOf(1)
    expect(send()).toBe(`Bearer ${tokenOf(1)}`)

    mockToken.value = tokenOf(2)
    expect(send).toThrow('outro usuário')
    expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard', { external: true })
  })

  // O ofetch entrega `Headers`: espalhá-lo como objeto perde todos os
  // cabeçalhos da chamada, sem erro.
  it('acrescenta o token sem descartar os cabeçalhos da chamada', () => {
    mockToken.value = 'jwt'
    useApi()
    const options = { headers: new Headers({ 'X-Search': 'termo' }) }

    capturedConfig.onRequest!({ options })

    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer jwt')
    expect(new Headers(options.headers).get('X-Search')).toBe('termo')
  })

  it('configures exponential retries for a waking API', () => {
    useApi()

    expect(capturedConfig.retry).toBe(2)
    expect(capturedConfig.retryStatusCodes).toEqual([502, 503, 504])
    expect(capturedConfig.timeout).toBe(15_000)
    expect(capturedConfig.retryDelay?.({ options: { retry: 2 } })).toBe(500)
    expect(capturedConfig.retryDelay?.({ options: { retry: 1 } })).toBe(1000)
  })
})
