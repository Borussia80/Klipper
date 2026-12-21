/**
 * singleFlight — PERF-02 da auditoria de 20/12/2026: o Painel buscava
 * categorias, contas e portadores várias vezes ao mesmo tempo. Chamadas
 * simultâneas pela mesma chave passam a compartilhar a mesma requisição em
 * voo. Não há cache: depois que a requisição termina, a próxima chamada busca
 * de novo, então os dados nunca ficam velhos por causa disto.
 */
import { describe, it, expect, vi } from 'vitest'
import { forgetInFlight, inFlightGeneration, singleFlight } from '../singleFlight'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('singleFlight', () => {
  it('compartilha uma única execução entre chamadas simultâneas da mesma chave', async () => {
    const pending = deferred<string[]>()
    const run = vi.fn(() => pending.promise)

    const first = singleFlight('recurso-a', run)
    const second = singleFlight('recurso-a', run)
    pending.resolve(['x'])

    expect(await first).toEqual(['x'])
    expect(await second).toEqual(['x'])
    expect(run, 'a segunda chamada deveria reaproveitar a requisição em voo').toHaveBeenCalledTimes(1)
  })

  it('executa de novo depois que a requisição anterior terminou (sem cache)', async () => {
    const run = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)

    expect(await singleFlight('recurso-b', run)).toBe(1)
    expect(await singleFlight('recurso-b', run)).toBe(2)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('não mistura chaves diferentes', async () => {
    const runA = vi.fn().mockResolvedValue('a')
    const runB = vi.fn().mockResolvedValue('b')

    const [a, b] = await Promise.all([singleFlight('chave-a', runA), singleFlight('chave-b', runB)])

    expect([a, b]).toEqual(['a', 'b'])
    expect(runA).toHaveBeenCalledTimes(1)
    expect(runB).toHaveBeenCalledTimes(1)
  })

  it('propaga a falha a todos que esperavam e libera a chave para nova tentativa', async () => {
    const pending = deferred<string>()
    const run = vi.fn(() => pending.promise)

    const first = singleFlight('recurso-c', run)
    const second = singleFlight('recurso-c', run)
    pending.reject(new Error('rede'))

    await expect(first).rejects.toThrow('rede')
    await expect(second).rejects.toThrow('rede')

    const retry = vi.fn().mockResolvedValue('ok')
    expect(await singleFlight('recurso-c', retry)).toBe('ok')
  })

  // Invalidação explícita: depois de uma mutação ou do logout, quem chegar
  // não pode receber uma resposta iniciada antes (outra versão dos dados ou
  // outro usuário).
  it('forgetInFlight(chave) faz a próxima chamada buscar de novo mesmo com a anterior em voo', async () => {
    const stale = deferred<string>()
    singleFlight('recurso-d', () => stale.promise)

    forgetInFlight('recurso-d')
    const fresh = vi.fn().mockResolvedValue('novo')

    expect(await singleFlight('recurso-d', fresh)).toBe('novo')
    expect(fresh).toHaveBeenCalledTimes(1)
    stale.resolve('velho')
  })

  it('a requisição esquecida, ao terminar, não libera a chave da requisição nova', async () => {
    const stale = deferred<string>()
    singleFlight('recurso-e', () => stale.promise)
    forgetInFlight('recurso-e')
    const fresh = deferred<string>()
    const freshRun = vi.fn(() => fresh.promise)
    const first = singleFlight('recurso-e', freshRun)

    stale.resolve('velho')
    await stale.promise
    await Promise.resolve()
    const joined = singleFlight('recurso-e', freshRun)
    fresh.resolve('novo')

    expect(await first).toBe('novo')
    expect(await joined).toBe('novo')
    expect(freshRun).toHaveBeenCalledTimes(1)
  })

  it('forgetInFlight() sem chave esquece todas (logout)', async () => {
    singleFlight('recurso-f', () => deferred<string>().promise)
    singleFlight('recurso-g', () => deferred<string>().promise)

    forgetInFlight()
    const runF = vi.fn().mockResolvedValue('f')
    const runG = vi.fn().mockResolvedValue('g')

    expect(await singleFlight('recurso-f', runF)).toBe('f')
    expect(await singleFlight('recurso-g', runG)).toBe('g')
  })

  it('inFlightGeneration muda quando a chave é esquecida, e só a dela', () => {
    const accounts = inFlightGeneration('geracao-a')
    const members = inFlightGeneration('geracao-b')

    forgetInFlight('geracao-a')

    expect(inFlightGeneration('geracao-a')).not.toBe(accounts)
    expect(inFlightGeneration('geracao-b')).toBe(members)
  })

  it('forgetInFlight() sem chave muda a geração de todas', () => {
    const before = inFlightGeneration('geracao-c')

    forgetInFlight()

    expect(inFlightGeneration('geracao-c')).not.toBe(before)
  })
})
