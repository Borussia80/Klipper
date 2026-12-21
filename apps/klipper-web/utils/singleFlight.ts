// Chamadas simultâneas pela mesma chave compartilham a requisição em voo
// (PERF-02). Não é cache: a chave é liberada assim que a requisição termina,
// com sucesso ou falha, e a próxima chamada busca de novo.
//
// O mapa é do módulo, e isso só é seguro porque o app é SPA (`ssr: false`):
// há um usuário por aba. Com SSR, ele seria compartilhado entre requisições de
// usuários diferentes e precisaria de escopo por requisição.
const inFlight = new Map<string, Promise<unknown>>()

export function singleFlight<T>(key: string, run: () => Promise<T>): Promise<T> {
  const current = inFlight.get(key)
  if (current) return current as Promise<T>

  const request: Promise<T> = run().finally(() => {
    // Só libera se ainda for a dela: uma requisição esquecida que termina
    // depois não pode soltar a chave de uma mais nova.
    if (inFlight.get(key) === request) inFlight.delete(key)
  })
  inFlight.set(key, request)
  return request
}

// Depois de uma mutação ou do logout, quem chegar não pode receber uma
// resposta iniciada antes: seria outra versão dos dados, ou de outro usuário.
export function forgetInFlight(key?: string) {
  if (key === undefined) inFlight.clear()
  else inFlight.delete(key)
}
