import { chromium } from './vite/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), headless: true, args: ['--no-sandbox'] })
const origin = 'http://127.0.0.1:4104'
const ctrl = async path => (await fetch('http://127.0.0.1:4010/__test/' + path)).json()
const scenarios = []
let context, page, errors, violations
async function scenario(name, fn, options = {}) {
  try {
    await ctrl('reset')
    context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...options })
    page = await context.newPage()
    page.setDefaultTimeout(10000)
    errors = []; violations = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (/violat.*content security policy|content security policy.*violat/i.test(msg.text())) violations.push(msg.text()) })
    await fn()
    assert.deepEqual(errors, [])
    assert.deepEqual(violations, [])
    scenarios.push({ name, status: 'passed' })
    console.log('PASS', name)
  } catch (e) {
    scenarios.push({ name, status: 'failed', error: e.message })
    console.log('FAIL', name, e.message)
  } finally { await context?.close() }
}
const goto = path => page.goto(origin + path, { waitUntil: 'domcontentloaded' })
const dashboard = async () => { await page.waitForURL('**/dashboard'); await page.locator('h1').first().waitFor(); }
const transactions = async () => { await page.waitForURL('**/transacoes'); await page.getByText('Compra de teste 1', { exact: true }).first().waitFor() }
async function login() {
  await goto('/login')
  await page.getByRole('textbox', { name: 'E-mail' }).fill('teste@example.com')
  await page.getByLabel('Senha', { exact: true }).fill('synthetic-password')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await dashboard()
  await page.waitForLoadState('networkidle')
}
await scenario('sem sessão, rota protegida vai ao login e CSP estrita', async () => {
  const r = await goto('/transacoes')
  await page.waitForURL('**/login')
  await page.getByRole('button', { name: 'Entrar', exact: true }).waitFor()
  assert.match(r.headers()['content-security-policy'], /script-src 'self';/)
  assert.equal((await context.cookies()).some(c => c.name === 'klipper_token'), false)
})
await scenario('só refresh HttpOnly recupera sessão', async () => {
  await login()
  const c = (await context.cookies()).find(c => c.name === 'klipper_refresh')
  assert.ok(c && c.httpOnly && c.sameSite === 'Lax' && c.path === '/api/v1/auth')
  await context.clearCookies({ name: 'klipper_token' })
  const before = (await ctrl('events')).refreshes
  await goto('/transacoes')
  await transactions()
  assert.equal((await ctrl('events')).refreshes, before + 1)
})
await scenario('token vencido com refresh válido; rajada de 401', async () => {
  await login()
  await ctrl('expire')
  const before = (await ctrl('events'))
  await page.getByRole('link', { name: 'Movimento', exact: true }).click()
  await transactions()
  // Wait for dashboard data requests to settle (not used to mask refresh errors).
  await page.waitForLoadState('networkidle')
  const after = await ctrl('events')
  const burst = after.events.slice(before.events.length).filter(e => !e.authorized && !e.p.endsWith('/auth/refresh') && e.method === 'GET')
  assert.ok(burst.length >= 2, 'not a burst: ' + JSON.stringify(after.events.slice(before.events.length)))
  assert.equal(after.refreshes, before.refreshes + 1, 'refresh must be single-flight')
})
await scenario('token vencido com refresh recusado encerra sessão', async () => {
  await login()
  await ctrl('expire')
  await ctrl('refuse')
  const before = (await ctrl('events')).refreshes
  await page.getByRole('link', { name: 'Movimento', exact: true }).click()
  await page.waitForURL('**/login')
  assert.ok(!(await context.cookies()).some(c => c.name === 'klipper_token'))
  const after = await ctrl('events')
  assert.equal(after.refreshes, before + 1, JSON.stringify(after.events))
})
await scenario('recarga completa com token vencido e refresh válido', async () => {
  await login()
  await ctrl('expire')
  const before = (await ctrl('events')).refreshes
  await goto('/transacoes')
  await transactions()
  assert.equal((await ctrl('events')).refreshes, before + 1)
})
await scenario('recarga completa com token vencido e refresh recusado', async () => {
  await login()
  await ctrl('expire')
  await ctrl('refuse')
  const before = (await ctrl('events'))
  await goto('/transacoes')
  await page.waitForURL('**/login')
  await page.getByRole('button', { name: 'Entrar', exact: true }).waitFor()
  await page.waitForLoadState('networkidle')
  assert.ok(!(await context.cookies()).some(c => c.name === 'klipper_token'))
  const after = await ctrl('events')
  assert.equal(after.refreshes, before.refreshes + 1, JSON.stringify(after.events.slice(before.events.length)))
})
await scenario('entrada direta em rota dinâmica autenticada', async () => {
  await login()
  await goto('/contas/1')
  await page.getByRole('heading', { name: 'Conta Corrente Teste' }).waitFor()
  await page.getByText('Movimento sintético', { exact: false }).first().waitFor()
})
await scenario('mutação de saldo com falha 503 não é repetida', async () => {
  await login()
  await goto('/contas')
  await page.getByRole('button', { name: 'Editar Conta Corrente Teste' }).click()
  await page.getByRole('textbox', { name: 'Saldo inicial da conta' }).fill('1200,50')
  await ctrl('fail-mutation')
  const before = (await ctrl('events')).events.length
  await page.getByRole('button', { name: 'Salvar conta' }).click()
  await page.getByText('Não foi possível salvar. Tente novamente.', { exact: true }).waitFor()
  await page.waitForTimeout(1800)
  const mutations = (await ctrl('events')).events.slice(before).filter(e => e.method === 'PATCH' && e.p.endsWith('/accounts/1'))
  assert.equal(mutations.length, 1)
})
await scenario('PWA controla página, fontes locais e API não cacheada', async () => {
  await login()
  await goto('/transacoes')
  await transactions()
  const manifest = await page.request.get(origin + '/manifest.webmanifest')
  assert.equal((await manifest.json()).display, 'standalone')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const fonts = await page.evaluate(async () => {
    await document.fonts.load('400 16px Inter')
    await document.fonts.load('600 16px "Space Grotesk"')
    return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)
  })
  assert.ok(fonts.some(f => f.includes('Inter')) && fonts.some(f => f.includes('Space Grotesk')), JSON.stringify(fonts))
  const cachedApi = () => page.evaluate(async () => {
    const keys = await caches.keys()
    return (await Promise.all(keys.map(async key => (await (await caches.open(key)).keys()).map(r => r.url)))).flat().filter(u => new URL(u).pathname.startsWith('/api/'))
  })
  assert.deepEqual(await cachedApi(), [])
  await context.setOffline(true)
  const offline = await page.evaluate(async () => { try { return (await fetch('/api/v1/transactions')).status } catch { return null } })
  assert.equal(offline, null)
  await context.setOffline(false)
})
const build2 = page => page.waitForFunction(() => document.querySelector('meta[name="proof-build"]')?.getAttribute('content') === '2', undefined, { timeout: 15000 })
await scenario('PWA atualiza automaticamente duas abas abertas após publicação', async () => {
  await login()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const other = await context.newPage()
  other.on('pageerror', e => errors.push(e.message))
  other.on('console', msg => { if (/violat.*content security policy|content security policy.*violat/i.test(msg.text())) violations.push(msg.text()) })
  await other.goto(origin + '/transacoes')
  await other.getByText('Compra de teste 1', { exact: true }).first().waitFor()
  await other.waitForFunction(() => !!navigator.serviceWorker.controller)
  await other.waitForLoadState('networkidle')
  // Induce only a real SW update check; the app must reload both clients itself.
  await ctrl('switch')
  console.log('  publicação B: verificação de atualização do SW em duas abas A')
  await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; await reg.update() }).catch(e => {
    if (!String(e).includes('Execution context was destroyed')) throw e
  })
  await Promise.all([build2(page), build2(other)])
  await dashboard()
  await other.getByText('Compra de teste 1', { exact: true }).first().waitFor()
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller))
  assert.ok(await other.evaluate(() => !!navigator.serviceWorker.controller))
  assert.equal(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat().filter(u => new URL(u).pathname.startsWith('/api/')).length), 0)
  await other.close()
})
await scenario('aba anterior sem SW navega após publicação e recupera o chunk removido', async () => {
  await login()
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), false)
  // The old route must never have been loaded. Capture the exact old URL from disk.
  const oldBudget = readdirSync('vite/dist/assets').filter(f => /^orcamento-.*\.js$/.test(f))
  assert.equal(oldBudget.length, 1, JSON.stringify(oldBudget))
  const oldUrl = origin + '/assets/' + oldBudget[0]
  assert.equal((await page.request.get(oldUrl)).status(), 200)
  assert.ok(!page.url().endsWith('/orcamento'))
  await ctrl('switch')
  assert.equal((await page.request.get(oldUrl)).status(), 404)
  console.log('  chunk da publicação A: servidor B confirma 404')
  const missing = page.waitForResponse(r => r.url() === oldUrl && r.status() === 404)
  await page.getByRole('link', { name: 'Orçamento', exact: true }).click()
  await missing
  await build2(page)
  await page.waitForURL('**/orcamento')
  await page.getByRole('heading', { name: 'Orçamento', exact: true }).waitFor()
  assert.equal(await page.locator('h1').getAttribute('data-proof-build'), '2')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('klipper:chunk-reload')), null, 'successful recovery clears guard')
}, { serviceWorkers: 'block' })

await scenario('falha persistente de chunk não entra em loop de recarga', async () => {
  await login()
  await ctrl('switch')
  const nextBudget = readdirSync('dist-b/assets').filter(f => /^orcamento-.*\.js$/.test(f))
  assert.equal(nextBudget.length, 1)
  // Deliberately break the new version too; old chunk is already absent on B.
  await page.route('**/assets/' + nextBudget[0], route => route.fulfill({ status: 404, body: 'synthetic unavailable' }))
  let documents = 0
  page.on('request', request => { if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents++ })
  const failure = page.waitForResponse(r => r.url().endsWith('/' + nextBudget[0]) && r.status() === 404)
  await page.getByRole('link', { name: 'Orçamento', exact: true }).click()
  await failure
  await page.waitForURL('**/orcamento')
  await page.waitForTimeout(1500)
  assert.equal(documents, 1, 'one document recovery; do not loop')
  const guard = await page.evaluate(() => sessionStorage.getItem('klipper:chunk-reload'))
  assert.equal(new URL(guard).pathname, '/orcamento')
  // The deliberate missing module may reject startup; no other page error is accepted.
  assert.ok(errors.every(e => /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(e)), JSON.stringify(errors))
  errors.length = 0
}, { serviceWorkers: 'block' })

await browser.close()
console.log(JSON.stringify(scenarios, null, 2))
if(scenarios.some(s => s.status !== 'passed')) process.exitCode=1
