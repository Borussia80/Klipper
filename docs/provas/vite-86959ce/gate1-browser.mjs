import { chromium } from './vite/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), headless: true, args: ['--no-sandbox'] })
const origin = 'http://127.0.0.1:4104'
const ctrl = async path => (await fetch('http://127.0.0.1:4010/__test/' + path)).json()
const scenarios = []
let context, page, errors, violations
async function scenario(name, fn) {
  try {
    await ctrl('reset')
    context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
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
await scenario('PWA instala SW, fontes locais, API não cacheada e atualização de build', async () => {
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
  await ctrl('switch')
  // Reload on controllerchange; autoUpdate clientsClaim may already reload.
  await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; await reg.update() }).catch(() => {})
  await page.waitForFunction(() => document.querySelector('meta[name="proof-build"]')?.getAttribute('content') === '2', { timeout: 20000 }).catch(async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.querySelector('meta[name="proof-build"]')?.getAttribute('content') === '2') })
  await transactions()
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller))
  assert.deepEqual(await cachedApi(), [])
})
await browser.close()
console.log(JSON.stringify(scenarios, null, 2))
if(scenarios.some(s => s.status !== 'passed')) process.exitCode=1
