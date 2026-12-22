<template>
  <div style="padding:20px;max-width:760px">
    <NuxtLink to="/contas" class="back-link">← Contas</NuxtLink>
    <h1>{{ accountName }}</h1>
    <form class="history-period" @submit.prevent="loadHistory()">
      <label>De <input v-model="from" type="date" required /></label>
      <label>Até <input v-model="to" type="date" :min="from" required /></label>
      <button class="btn btn-g" type="submit" :disabled="loading">Aplicar período</button>
    </form>
    <div v-if="error" role="alert" class="error">
      {{ error }}
      <button class="btn btn-g retry" type="button" :disabled="loading" @click="loadHistory()">Tentar novamente</button>
    </div>
    <UiSkeletonCard v-if="loading && !history" />
    <template v-else-if="history">
      <p class="eyebrow">Histórico de saldo</p>
      <div class="balance-card">
        <span>Saldo realizado no período</span>
        <strong class="mono">{{ formatBRL(Number(history.closing_balance)) }}</strong>
        <small>Saldo inicial: {{ formatBRL(Number(history.opening_balance)) }}</small>
      </div>
      <div v-if="!history.entries.length" class="empty">Não há movimentos efetivados neste período.</div>
      <ol v-else class="history-list">
        <li v-for="entry in history.entries" :key="entry.id">
          <span>{{ entry.description }} · {{ formatFullDate(entry.occurred_on) }}</span>
          <span class="mono" :class="Number(entry.delta) >= 0 ? 'income' : 'expense'">
            {{ Number(entry.delta) >= 0 ? '+' : '−' }} {{ formatBRL(Math.abs(Number(entry.delta))) }}
          </span>
          <strong class="mono">{{ formatBRL(Number(entry.balance)) }}</strong>
        </li>
      </ol>
      <button v-if="history.next_cursor" class="btn btn-g" style="min-height:44px;margin-top:16px" type="button" :disabled="loading" @click="loadHistory(history.next_cursor)">
        {{ loading ? 'Carregando…' : 'Carregar mais movimentos' }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Account, BalanceHistory, BalanceHistoryEntry } from '~/composables/useAccounts'

definePageMeta({ layout: 'app' })
const route = useRoute()
const { accounts, fetchBalanceHistory } = useAccounts()
const { formatBRL, formatFullDate } = useFormatters()
const history = ref<BalanceHistory | null>(null)
const error = ref<string | null>(null)
const id = Number(route.params.id)
const loadedAccountName = ref<string | null>(null)
const accountName = computed(() => loadedAccountName.value ?? accounts.value.find((account: Account) => account.id === id)?.name ?? 'Conta')
const loading = ref(false)
const today = new Date()
function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const from = ref(localDate(new Date(today.getFullYear(), today.getMonth() - 11, 1)))
const to = ref(localDate(today))
let activeFrom = from.value
let activeTo = to.value
let version = 0

async function loadHistory(cursor?: string) {
  const request = ++version
  if (!cursor) {
    activeFrom = from.value
    activeTo = to.value
    history.value = null
  }
  loading.value = true
  error.value = null
  try {
    const page: BalanceHistory = await fetchBalanceHistory(id, activeFrom, activeTo, cursor)
    if (request !== version) return
    loadedAccountName.value = page.account?.name ?? loadedAccountName.value
    if (cursor && history.value) {
      if (page.opening_balance !== history.value.opening_balance ||
        page.closing_balance !== history.value.closing_balance ||
        (page.page_opening_balance !== undefined && page.page_opening_balance !== (history.value.entries.at(-1)?.balance ?? history.value.opening_balance))) {
        history.value = null
        error.value = 'O histórico mudou durante a consulta. Aplique o período novamente.'
        return
      }
      const ids = new Set(history.value.entries.map((entry: BalanceHistoryEntry) => entry.id))
      history.value = { ...page, entries: [...history.value.entries, ...page.entries.filter(entry => !ids.has(entry.id))] }
    } else {
      history.value = page
    }
  } catch {
    if (request === version) error.value = 'Não foi possível carregar o histórico de saldo. Tente novamente.'
  } finally {
    if (request === version) loading.value = false
  }
}
onMounted(() => loadHistory())
onUnmounted(() => { version++ })
</script>

<style scoped>
.history-period { display:flex; flex-wrap:wrap; align-items:end; gap:12px; margin:16px 0; }
.history-period label { display:grid; gap:4px; font-size:12px; color:var(--t2); }
.history-period input { min-height:44px; font-size:16px; background:var(--sf); color:var(--t1); border:1px solid var(--bd); border-radius:var(--r-sm); padding:8px; }
.history-period button { min-height:44px; }

.back-link { color: var(--blue); font-size: 13px; text-decoration: none; }
.retry { display: block; min-height: 44px; margin-top: 10px; }
h1 { color: var(--t1); font-size: 24px; margin: 4px 0 18px; }
.eyebrow { color: var(--t3); font-size: 11px; margin: 18px 0 0; text-transform: uppercase; letter-spacing: .08em; }
.balance-card { background: var(--sf); border: 1px solid var(--bd2); border-radius: var(--r); display: grid; gap: 6px; padding: 18px; }
.balance-card span, .balance-card small { color: var(--t3); font-size: 12px; }
.balance-card strong { color: var(--t1); font-size: 24px; }
.history-list { list-style: none; margin: 16px 0; padding: 0; }
.history-list li { display: grid; grid-template-columns: 1fr auto auto; gap: 14px; align-items: center; border-bottom: 1px solid var(--bd); color: var(--t2); font-size: 13px; padding: 12px 0; }
.income { color: var(--ok); }.expense { color: var(--alert); }.empty, .error { color: var(--t3); padding: 18px 0; }.error { color: var(--alert); }
@media (max-width: 420px) { .history-list li { grid-template-columns: 1fr auto; }.history-list li strong { grid-column: 2; } }
</style>
