import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import Login from '../login.vue'

const login = vi.fn()
const signUp = vi.fn()

mockNuxtImport('useAuth', () => () => ({ login, signUp }))

type Page = Awaited<ReturnType<typeof mountSuspended>>
const fill = (page: Page, label: string, value: string) => page.get(`input[aria-label="${label}"]`).setValue(value)
const submit = async (page: Page) => {
  await page.get('button.btn-p').trigger('click')
  await flushPromises()
}
const openSignUp = async (page: Page) => {
  await page.findAll('button').find((b: { text: () => string }) => b.text() === 'Criar conta')!.trigger('click')
}

// ARCH-017.
describe('login.vue', () => {
  beforeEach(() => {
    login.mockReset()
    signUp.mockReset()
  })

  it('entra com e-mail e senha, pelo botão e pela tecla Enter', async () => {
    const page = await mountSuspended(Login)
    await fill(page, 'E-mail', 'ana@example.com')
    await fill(page, 'Senha', 'senha-ficticia')

    await submit(page)
    await page.get('input[aria-label="Senha"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(login.mock.calls).toEqual([['ana@example.com', 'senha-ficticia'], ['ana@example.com', 'senha-ficticia']])
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('não envia nada com campo vazio', async () => {
    const page = await mountSuspended(Login)
    await submit(page)
    await fill(page, 'E-mail', 'ana@example.com')
    await submit(page)

    expect(login).not.toHaveBeenCalled()
  })

  it.each([
    [{ data: { error: 'Muitas tentativas. Tente novamente mais tarde.' } }, 'Muitas tentativas. Tente novamente mais tarde.'],
    [{ statusCode: 401, data: { error: 'E-mail ou senha inválidos' } }, 'E-mail ou senha inválidos'],
    [{ statusCode: 401 }, 'E-mail ou senha incorretos.'],
    [new Error('sem resposta'), 'O servidor não respondeu. Tente de novo.'],
    [{ statusCode: 500, data: { error: 'Internal Server Error' } }, 'O servidor não respondeu. Tente de novo.'],
    [{ statusCode: 502, data: { error: { code: '502', message: 'bad gateway' } } }, 'O servidor não respondeu. Tente de novo.'],
  ])('mostra o erro e libera o botão para tentar de novo', async (failure, message) => {
    login.mockRejectedValue(failure)
    const page = await mountSuspended(Login)
    await fill(page, 'E-mail', 'ana@example.com')
    await fill(page, 'Senha', 'errada')
    await submit(page)

    expect(page.get('[role="alert"]').text()).toBe(message)
    expect(page.get('button.btn-p').attributes('disabled')).toBeUndefined()
  })

  it('trava o botão enquanto a entrada está em andamento', async () => {
    login.mockReturnValue(new Promise(() => {}))
    const page = await mountSuspended(Login)
    await fill(page, 'E-mail', 'ana@example.com')
    await fill(page, 'Senha', 'senha-ficticia')
    await submit(page)

    expect(page.get('button.btn-p').attributes('disabled')).toBeDefined()
  })

  it('recusa o cadastro com senhas diferentes, sem chamar a API', async () => {
    const page = await mountSuspended(Login)
    await openSignUp(page)
    await fill(page, 'E-mail', 'bia@example.com')
    await fill(page, 'Senha', 'senha-ficticia')
    await fill(page, 'Confirmar senha', 'outra')
    await submit(page)

    expect(page.get('[role="alert"]').text()).toBe('As senhas não conferem.')
    expect(signUp).not.toHaveBeenCalled()
  })

  it('depois do cadastro, volta para a entrada com as senhas limpas', async () => {
    signUp.mockResolvedValue({})
    const page = await mountSuspended(Login)
    await openSignUp(page)
    await fill(page, 'Nome', 'Bia')
    await fill(page, 'E-mail', 'bia@example.com')
    await fill(page, 'Senha', 'senha-ficticia')
    await fill(page, 'Confirmar senha', 'senha-ficticia')
    await submit(page)

    expect(signUp).toHaveBeenCalledWith('bia@example.com', 'senha-ficticia', 'Bia')
    expect(page.get('[role="status"]').text()).toContain('Conta criada.')
    expect(page.get('button.btn-p').text()).toBe('Entrar')
    expect((page.get('input[aria-label="Senha"]').element as HTMLInputElement).value).toBe('')
    expect(login).not.toHaveBeenCalled()
  })

  it('no cadastro, também separa servidor fora do ar de dado recusado', async () => {
    signUp.mockRejectedValue(new Error('sem resposta'))
    const page = await mountSuspended(Login)
    await openSignUp(page)
    await fill(page, 'E-mail', 'bia@example.com')
    await fill(page, 'Senha', 'senha-ficticia')
    await fill(page, 'Confirmar senha', 'senha-ficticia')
    await submit(page)

    expect(page.get('[role="alert"]').text()).toBe('O servidor não respondeu. Tente de novo.')
  })

  it('mostra os erros de validação do cadastro', async () => {
    signUp.mockRejectedValue({ data: { errors: ['E-mail já está em uso', 'Senha curta'] } })
    const page = await mountSuspended(Login)
    await openSignUp(page)
    await fill(page, 'E-mail', 'bia@example.com')
    await fill(page, 'Senha', 'x')
    await fill(page, 'Confirmar senha', 'x')
    await submit(page)

    expect(page.get('[role="alert"]').text()).toBe('E-mail já está em uso, Senha curta')
  })
})
