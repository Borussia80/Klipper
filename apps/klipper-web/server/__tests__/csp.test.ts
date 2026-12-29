import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'

interface Event { context: { cspNonce?: string }; csp?: string }
type RenderHook = (html: { head: string[]; bodyAppend: string[] }, ctx: { event: Event }) => void

let handler: (event: Event) => void
let render: RenderHook

// Em produção o Nitro fornece estes nomes; aqui o teste os fornece.
beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (fn: unknown) => fn)
  vi.stubGlobal('setResponseHeader', (event: Event, name: string, value: string) => {
    if (name === 'Content-Security-Policy') event.csp = value
  })
  vi.stubGlobal('defineNitroPlugin', (fn: (app: unknown) => void) =>
    fn({ hooks: { hook: (name: string, run: RenderHook) => { if (name === 'render:html') render = run } } }))
  handler = (await import('../middleware/csp')).default as unknown as typeof handler
  await import('../plugins/csp-nonce')
})

const respond = () => {
  const event: Event = { context: {} }
  handler(event)
  return event
}
const directive = (event: Event, name: string) => event.csp!.split('; ').find((d) => d.startsWith(`${name} `))

// ARCH-029.
describe('CSP', () => {
  beforeEach(() => {
    useRuntimeConfig().public.apiBase = ''
    vi.stubEnv('NODE_ENV', 'production')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('em produção, só roda script da origem ou com o nonce da resposta', () => {
    const event = respond()

    expect(event.context.cspNonce).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(directive(event, 'script-src')).toBe(`script-src 'self' 'nonce-${event.context.cspNonce}'`)
  })

  it('gera um nonce novo a cada resposta', () => {
    expect(new Set(Array.from({ length: 50 }, () => respond().context.cspNonce)).size).toBe(50)
  })

  it('não deixa embutir o app nem mudar a base ou o destino dos formulários', () => {
    const event = respond()

    expect(directive(event, 'default-src')).toBe("default-src 'self'")
    expect(directive(event, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    expect(directive(event, 'base-uri')).toBe("base-uri 'self'")
    expect(directive(event, 'form-action')).toBe("form-action 'self'")
  })

  it('só conecta à própria origem e, sem proxy, à origem da API', () => {
    expect(directive(respond(), 'connect-src')).toBe("connect-src 'self'")
    useRuntimeConfig().public.apiBase = 'https://api.example.com/caminho'
    expect(directive(respond(), 'connect-src')).toBe("connect-src 'self' https://api.example.com")
  })

  it('põe o nonce nos scripts inline e deixa arquivos e JSON como estão', () => {
    const external = '<script type="module" src="/_nuxt/app.js" crossorigin></script>'
    const json = '<script type="application/json" id="__NUXT_DATA__">[]</script>'
    const html = { head: [external], bodyAppend: ['<script>window.__NUXT__={}</script>' + json] }

    render(html, { event: { context: { cspNonce: 'abc' } } })

    expect(html.head).toEqual([external])
    expect(html.bodyAppend).toEqual(['<script nonce="abc">window.__NUXT__={}</script>' + json])
  })
})
