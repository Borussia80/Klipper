import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Com `ssr: false`, é só isto que existe na tela até o app montar.
describe('tela de abertura', () => {
  const html = readFileSync('app/spa-loading-template.html', 'utf8')

  it('diz que o Klipper está abrindo, inclusive para leitor de tela', () => {
    expect(html).toContain('role="status"')
    expect(html).toContain('Abrindo o Klipper')
  })

  it('não depende de script, que o CSP bloquearia sem nonce', () => {
    expect(html).not.toMatch(/<script|\son\w+=/i)
  })
})
