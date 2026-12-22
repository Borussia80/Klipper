/**
 * settleWithConcurrency — PERF-08 da auditoria de 20/12/2026: a exclusão em
 * lote disparava um DELETE simultâneo por item. Executa com um limite de
 * chamadas em voo e devolve o resultado de cada item na ordem de entrada, no
 * formato de Promise.allSettled.
 */
import { describe, it, expect } from 'vitest'
import { settleWithConcurrency } from '../settleWithConcurrency'

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

describe('settleWithConcurrency', () => {
  it('nunca passa do limite de chamadas em voo', async () => {
    let inFlight = 0
    let peak = 0
    const items = Array.from({ length: 20 }, (_, i) => i)

    await settleWithConcurrency(items, 4, async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await tick()
      inFlight -= 1
    })

    expect(peak, 'no máximo 4 ao mesmo tempo').toBe(4)
  })

  it('executa todos os itens uma vez e devolve na ordem de entrada', async () => {
    const calls: number[] = []
    const items = [5, 1, 4, 2, 3]

    const results = await settleWithConcurrency(items, 2, async (n) => {
      calls.push(n)
      await new Promise((resolve) => setTimeout(resolve, n))
      return n * 10
    })

    expect(calls.sort()).toEqual([1, 2, 3, 4, 5])
    expect(results).toEqual(items.map((n) => ({ status: 'fulfilled', value: n * 10 })))
  })

  it('uma falha não interrompe os demais e aparece como rejected na posição dela', async () => {
    const results = await settleWithConcurrency([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error('falhou')
      return n
    })

    expect(results[0]).toEqual({ status: 'fulfilled', value: 1 })
    expect(results[1].status).toBe('rejected')
    expect((results[1] as PromiseRejectedResult).reason).toEqual(new Error('falhou'))
    expect(results[2]).toEqual({ status: 'fulfilled', value: 3 })
  })

  it('lista vazia não chama nada', async () => {
    expect(await settleWithConcurrency([], 4, async () => 1)).toEqual([])
  })
})
