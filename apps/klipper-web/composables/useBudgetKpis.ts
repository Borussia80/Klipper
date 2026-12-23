export function freeAmount(allocated: number, spent: number): number {
  return allocated - spent
}

export function budgetSpentRatio(spent: number, allocated: number): number | null {
  if (allocated <= 0) return null
  return spent / allocated
}
