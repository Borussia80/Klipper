// Chamadas simultâneas pela mesma chave compartilham a requisição em voo
// (PERF-02). Não é cache: a chave é liberada assim que a requisição termina,
// com sucesso ou falha, e a próxima chamada busca de novo.
const inFlight = new Map<string, Promise<unknown>>()

export function singleFlight<T>(key: string, run: () => Promise<T>): Promise<T> {
  const current = inFlight.get(key)
  if (current) return current as Promise<T>

  const request = run().finally(() => inFlight.delete(key))
  inFlight.set(key, request)
  return request
}
