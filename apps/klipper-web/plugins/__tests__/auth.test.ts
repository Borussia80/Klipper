import { describe, it, expect, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import plugin from '../auth'

const mockNavigateTo = vi.fn()
const mockToken = ref<string | null>(null)
const fetchCurrentUser = vi.fn()

mockNuxtImport('useApi', () => () => ({ token: mockToken }))
mockNuxtImport('useAuth', () => () => ({ user: ref(null), fetchCurrentUser }))
mockNuxtImport('navigateTo', () => (...args: unknown[]) => mockNavigateTo(...args))

const tokenOf = (id: number, version = 1) => `x.${btoa(JSON.stringify({ user_id: id, version }))}.x`

describe('plugin auth', () => {
  // O cookie do token é comum às abas: o login de outra pessoa em outra aba
  // troca o token desta, que ainda mostra os dados de quem estava antes.
  it('recarrega a aba quando o token passa a ser de outro usuário, e só então', async () => {
    mockToken.value = tokenOf(1)
    await plugin(useNuxtApp())
    expect(fetchCurrentUser).toHaveBeenCalledTimes(1)

    mockToken.value = tokenOf(1, 2)
    await nextTick()
    mockToken.value = null
    await nextTick()
    expect(mockNavigateTo).not.toHaveBeenCalled()

    mockToken.value = tokenOf(2)
    await nextTick()
    expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard', { external: true })
  })
})
