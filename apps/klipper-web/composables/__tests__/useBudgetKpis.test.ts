/**
 * useBudgetKpis tests — funções puras que orquestram orcamento.vue.
 * Sem chamadas de API: só transformação de dados já buscados.
 */
import { describe, it, expect } from 'vitest'
import { freeAmount, budgetSpentRatio } from '../useBudgetKpis'

describe('freeAmount', () => {
  it('subtracts spent from allocated', () => {
    expect(freeAmount(10000, 8132)).toBe(1868)
  })

  it('can be negative when spent exceeds allocated', () => {
    expect(freeAmount(10000, 12000)).toBe(-2000)
  })
})

describe('budgetSpentRatio', () => {
  it('divides spent by allocated', () => {
    expect(budgetSpentRatio(8132, 10000)).toBeCloseTo(0.8132, 4)
  })

  it('can exceed 1 when over budget, without clamping', () => {
    expect(budgetSpentRatio(12000, 10000)).toBeCloseTo(1.2, 4)
  })

  it('returns null when allocated is zero', () => {
    expect(budgetSpentRatio(100, 0)).toBeNull()
  })

  it('returns null when allocated is negative', () => {
    expect(budgetSpentRatio(100, -50)).toBeNull()
  })
})
