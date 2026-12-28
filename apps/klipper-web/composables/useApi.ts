const REFRESH_PATH = '/api/v1/auth/refresh'
const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

// Renovação em andamento, compartilhada por todas as chamadas (PERF-05): uma
// rajada de 401 depois de a sessão expirar faz um refresh só, e um logout só
// quando ele é recusado.
let renewal: Promise<void> | null = null

function isUnauthorized(error: unknown): boolean {
  const failure = error as { response?: { status?: number }; statusCode?: number }
  return (failure?.response?.status ?? failure?.statusCode) === 401
}

// O retry de 502/503/504 vale só para leitura: numa mutação, o servidor pode
// ter aplicado a operação antes de a resposta se perder, e repetir duplicaria
// o lançamento.
function withoutMutationRetry<O extends { method?: string; retry?: number | false }>(
  options: O | undefined,
): O | undefined {
  const method = String(options?.method ?? 'GET').toUpperCase()
  if (!MUTATION_METHODS.has(method) || options?.retry !== undefined) return options
  return { ...options, retry: 0 } as O
}

export function useApi() {
  const config = useRuntimeConfig()
  const { addToast } = useToast()
  const { track } = useServerWaking()
  const cookieSecure =
    config.public.cookieSecure === 'true'
      ? true
      : config.public.cookieSecure === 'false'
        ? false
        : import.meta.env.PROD
  const token = useCookie<string | null>('klipper_token', {
    sameSite: 'lax',
    secure: cookieSecure,
    maxAge: 60 * 15,
  })

  const rawFetch = $fetch.create({
    baseURL: config.public.apiBase as string,
    credentials: 'include',
    timeout: 15_000,
    retry: 2,
    retryStatusCodes: [502, 503, 504],
    retryDelay: ({ options }) => 500 * 2 ** (2 - Number(options.retry ?? 0)),
    onRequest({ options }) {
      if (token.value) {
        // Sem isto, o que foi digitado por uma pessoa seria gravado na conta da outra.
        if (!isTabOwner(token.value)) {
          navigateTo('/dashboard', { external: true })
          throw new Error('O token desta aba passou a ser de outro usuário')
        }
        options.headers.set('Authorization', `Bearer ${token.value}`)
      }
    },
  })

  function endSession() {
    const hadToken = !!token.value
    token.value = null
    forgetInFlight()
    if (hadToken) {
      addToast('Sua sessão expirou. Faça login novamente.', 'warn')
    }
    navigateTo('/login')
  }

  // O access token dura 15 minutos, então 401 quase sempre é "expirou", não
  // "não autorizado": renova pelo refresh HttpOnly e repete a chamada uma vez,
  // sem o usuário perceber. Só desloga quando o próprio refresh é recusado —
  // deslogar direto no 401 jogaria pra tela de login quem só ficou 15 minutos
  // parado na mesma página.
  async function withRenewal<T>(
    request: Parameters<typeof rawFetch>[0],
    call: () => Promise<T>,
  ): Promise<T> {
    try {
      return await call()
    } catch (error) {
      if (!isUnauthorized(error) || request === REFRESH_PATH) {
        throw error
      }

      try {
        await renewSession()
      } catch {
        throw error
      }

      return await call()
    }
  }

  // Só o 401 do próprio refresh encerra a sessão. Rede fora, timeout ou 5xx
  // mantêm o token: a próxima chamada tenta renovar de novo. O refresh não
  // tem retry próprio porque quem o disparou já é repetido por quem chamar de
  // novo; repetir aqui só alongaria a espera de todas as chamadas na fila.
  function renewSession(): Promise<void> {
    renewal ??= rawFetch<{ token: string }>(REFRESH_PATH, { method: 'POST', retry: 0 })
      .then(
        (renewed) => {
          token.value = renewed.token
        },
        (refreshError: unknown) => {
          if (isUnauthorized(refreshError)) endSession()
          throw refreshError
        },
      )
      .finally(() => {
        renewal = null
      })
    return renewal
  }

  // `raw` passa pela mesma renovação: é por ele que `useTransactions` percorre
  // os cursores, e um 401 no meio da varredura descartaria a lista inteira.
  //
  // `track` fica por fora de tudo: as tentativas de retry e a renovação do
  // token são uma espera só para quem olha a tela, e contá-las em separado
  // faria o aviso de servidor acordando apagar e reacender no meio.
  const apiFetch = Object.assign(
    <T>(
      request: Parameters<typeof rawFetch>[0],
      options?: Parameters<typeof rawFetch>[1],
    ): Promise<T> => track(() => withRenewal(request, () => rawFetch<T>(request, withoutMutationRetry(options)))),
    {
      raw: <T>(
        request: Parameters<typeof rawFetch.raw>[0],
        options?: Parameters<typeof rawFetch.raw>[1],
      ) => track(() => withRenewal(request, () => rawFetch.raw<T>(request, withoutMutationRetry(options)))),
    },
  )

  return { apiFetch, token }
}
