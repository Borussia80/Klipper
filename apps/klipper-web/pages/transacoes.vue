<template>
  <div>
    <!-- Sticky header -->
    <div style="position:sticky;top:0;background:rgba(7,18,30,0.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--bd);padding:12px 20px;display:flex;align-items:center;gap:12px;z-index:10">
      <div>
        <h1 style="font-size:14px;font-weight:600;color:var(--t1);letter-spacing:-.015em">Transações</h1>
        <div style="font-size:11px;color:var(--t3)">{{ fmtMonthFull(selectedMonth) }} · {{ filteredTransactions.length }} lançamento{{ filteredTransactions.length !== 1 ? 's' : '' }}{{ nextCursor ? ' carregados' : '' }}</div>
      </div>
      <div style="display:flex;align-items:center;gap:4px;margin-left:auto">
        <button type="button" class="btn-i" aria-label="Mês anterior" @click="changeMonth(-1)">‹</button>
        <button type="button" class="btn-i" aria-label="Mês seguinte" @click="changeMonth(1)">›</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;min-width:0">

        <!-- View mode toggle (Compact vs Comfortable) -->
        <button
          type="button"
          class="btn-i"
          :title="isCompactView ? 'Mudar para visualização confortável' : 'Mudar para visualização compacta'"
          :aria-label="isCompactView ? 'Visualização confortável' : 'Visualização compacta'"
          @click="isCompactView = !isCompactView"
        >
          <UiAppIcon :name="isCompactView ? 'grid' : 'rows'" :size="15" />
        </button>

        <button class="btn btn-g add-btn" aria-label="Adicionar lançamento" @click="open('novo-lancamento')">
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
            <line x1="5.5" y1="1" x2="5.5" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="1" y1="5.5" x2="10" y2="5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          <span class="add-label">Adicionar</span>
        </button>
      </div>
    </div>

    <!-- Filtros combináveis (UX-09). O recorte vive na URL só com ids e valores
         fixos, para voltar/avançar restaurar a tela sem expor texto de lançamento. -->
    <div class="filter-bar">
      <div class="filter-pills" role="group" aria-label="Tipo">
        <button :class="['pill', activeFilter === 'all' ? 'on' : '']" :aria-pressed="activeFilter === 'all'" @click="updateQuery({ tipo: undefined })">Todos</button>
        <button :class="['pill', activeFilter === 'credit' ? 'on' : '']" :aria-pressed="activeFilter === 'credit'" @click="updateQuery({ tipo: 'credit' })">Entradas</button>
        <button :class="['pill', activeFilter === 'debit' ? 'on' : '']" :aria-pressed="activeFilter === 'debit'" @click="updateQuery({ tipo: 'debit' })">Saídas</button>
      </div>
      <div class="sel-wrap filter-select">
        <select
          class="fi fi-sel"
          aria-label="Conta"
          :value="accountFilter === undefined ? '' : String(accountFilter)"
          @change="updateQuery({ conta: ($event.target as HTMLSelectElement).value })"
        >
          <option value="">Todas as contas</option>
          <option v-for="account in accounts" :key="account.id" :value="String(account.id)">{{ account.name }}</option>
        </select>
      </div>
      <div class="sel-wrap filter-select">
        <select
          class="fi fi-sel"
          aria-label="Situação"
          :value="statusFilter ?? ''"
          @change="updateQuery({ situacao: ($event.target as HTMLSelectElement).value })"
        >
          <option value="">Todas as situações</option>
          <option v-for="option in STATUS_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </div>
      <div class="sel-wrap filter-select">
        <select
          class="fi fi-sel"
          aria-label="Categoria"
          :value="categoryFilter === undefined ? '' : String(categoryFilter)"
          @change="updateQuery({ categoria: ($event.target as HTMLSelectElement).value })"
        >
          <option value="">Todas as categorias</option>
          <option v-for="category in categories" :key="category.id" :value="String(category.id)">{{ category.name }}</option>
        </select>
      </div>
      <!-- O termo vai só para a API (que o filtra do log), nunca para a URL da página. -->
      <form role="search" class="filter-select filter-search" @submit.prevent="searchTerm = searchDraft.trim()">
        <input v-model="searchDraft" class="fi" type="search" aria-label="Buscar na descrição" placeholder="Buscar na descrição">
        <button class="btn btn-g" type="submit">Buscar</button>
      </form>
      <div v-if="activeChips.length" class="filter-chips">
        <span v-for="chip in activeChips" :key="chip.key" class="filter-chip" :data-testid="`filter-chip-${chip.key}`">
          {{ chip.label }}
          <button type="button" class="filter-chip-remove" :aria-label="`Remover filtro ${chip.label}`" @click="chip.remove">×</button>
        </span>
        <button type="button" class="bulk-link" @click="clearFilters">Limpar filtros</button>
      </div>
    </div>

    <!-- Bulk Actions Toolbar -->
    <div
      v-if="selectedIds.length > 0"
      class="bulk-toolbar"
    >
      <div style="display:flex;align-items:center;gap:10px">
        <span class="bulk-count">{{ selectedIds.length }} selecionada{{ selectedIds.length !== 1 ? 's' : '' }}</span>
        <button class="bulk-link" type="button" @click="selectAll">Selecionar carregadas ({{ filteredTransactions.length }})</button>
        <button class="bulk-link" type="button" @click="clearSelection">Limpar</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <button class="btn btn-g" style="color:var(--alert);border-color:rgba(232,115,90,0.4)" type="button" @click="confirmDeleteBulk">
          <UiAppIcon name="trash" :size="13" />
          Excluir selecionadas
        </button>
      </div>
    </div>

    <div style="padding:0 20px 32px">
      <!-- Skeleton while loading -->
      <UiSkeletonTransactionList v-if="isLoading" :count="4" />

      <template v-else>
        <div v-if="error" role="alert" style="background:var(--ald);border:1px solid var(--alert);border-radius:8px;padding:10px 14px;font-size:12px;color:var(--alert);margin:16px 0">{{ error }}</div>
        <UiEmptyState v-if="!error && !nextCursor && !filteredTransactions.length" size="lg" message="Nenhum lançamento no período.">
          <template #actions>
            <button class="btn btn-p" @click="open('novo-lancamento')">Adicionar lançamento</button>
            <NuxtLink to="/importar" class="btn btn-g">Importar extrato</NuxtLink>
          </template>
        </UiEmptyState>

        <template v-for="[date, txns] in groupedTransactions" :key="date">
          <div class="gh">
            <span class="gl">{{ formatDayMonth(date) }}</span>
            <span class="gr"></span>
            <span class="gc">{{ txns.length }} lançamento{{ txns.length !== 1 ? 's' : '' }}</span>
          </div>

          <!-- Transaction rows (Supports standard and compact density + multi-selection) -->
          <div
            v-for="t in txns"
            :key="t.id"
            class="txr"
            :class="{ 'is-compact': isCompactView, 'is-selected': selectedIds.includes(t.id) }"
            @click="open('editar-lancamento', t)"
          >
            <!-- Checkbox for bulk select -->
            <div class="tx-check" @click.stop="toggleSelect(t.id)">
              <input
                type="checkbox"
                :checked="selectedIds.includes(t.id)"
                :aria-label="`Selecionar transação ${t.description}`"
                class="tx-checkbox"
                @click.stop="toggleSelect(t.id)"
              />
            </div>

            <div class="tx-icon" style="border-radius:9px;background:rgba(43,125,244,0.1);display:flex;align-items:center;justify-content:center;color:var(--blue);flex-shrink:0">
              <UiAppIcon :name="t.transaction_type === 'credit' ? 'income' : 'expense'" :size="isCompactView ? 14 : 16" />
            </div>
            <div style="min-width:0">
              <div style="font-size:13px;font-weight:500;color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{ t.description }}</div>
              <div v-if="!isCompactView" style="font-size:11px;color:var(--t3);margin-top:1px">{{ t.transaction_type }}</div>
            </div>
            <div style="text-align:right;white-space:nowrap">
              <div
                class="mono"
                :style="`font-size:13px;color:${t.transaction_type === 'credit' ? 'var(--ok)' : 'var(--t2)'}`"
              >
                {{ t.transaction_type === 'credit' ? '+' : '-' }} {{ formatBRL(parseFloat(t.amount)) }}
              </div>
              <div v-if="!isCompactView" style="font-size:10px;color:var(--t3);margin-top:1px">{{ formatDayMonth(t.occurred_on) }}</div>
            </div>
            <button
              type="button"
              class="tx-delete"
              :aria-label="`Excluir lançamento ${t.description}`"
              title="Excluir lançamento"
              @click.stop="confirmDeleteTransaction(t)"
            >
              <UiAppIcon name="trash" :size="14" />
            </button>
          </div>
        </template>
        <button v-if="nextCursor" type="button" class="btn btn-g" style="margin:16px auto;display:block;min-height:44px" :disabled="isLoadingMore" @click="fetchMore">
          {{ isLoadingMore ? 'Carregando…' : 'Carregar mais lançamentos' }}
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Transaction } from '~/composables/useTransactions'

definePageMeta({ layout: 'app' })
const { open } = useModal()
const { transactions, isLoading, error, fetchTransactions, fetchMore, nextCursor, isLoadingMore, deleteTransaction } = useTransactions()
const { accounts, fetchAccounts } = useAccounts()
const { categories, fetchCategories } = useCategories()
const router = useRouter()
// Rota atual lida do próprio router: reage na hora a cada mudança de query
// nesta mesma página, inclusive voltar/avançar do navegador.
const route = router.currentRoute
const { formatBRL, fmtMonthFull, formatDayMonth } = useFormatters()
const { addToast } = useToast()

type TypeFilter = 'all' | 'credit' | 'debit'
type StatusFilter = NonNullable<Transaction['status']>

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'previsto', label: 'Previsto' },
  { value: 'efetivado', label: 'Efetivado' },
  { value: 'conciliado', label: 'Conciliado' },
]

// O recorte da tela vem da URL (mes, tipo, conta, situacao). Valor inválido é
// ignorado em vez de virar filtro: a URL pode ter sido digitada ou colada.
function queryValue(name: string): string | undefined {
  const value = route.value.query[name]
  return typeof value === 'string' ? value : undefined
}

const selectedMonth = computed(() => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(queryValue('mes') ?? '')
  const today = new Date()
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, 1) : new Date(today.getFullYear(), today.getMonth(), 1)
})
const monthKey = computed(() => monthParam(selectedMonth.value))
const activeFilter = computed<TypeFilter>(() => {
  const value = queryValue('tipo')
  return value === 'credit' || value === 'debit' ? value : 'all'
})
function idFromQuery(name: string): number | undefined {
  const value = queryValue(name)
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : undefined
}
const accountFilter = computed(() => idFromQuery('conta'))
const categoryFilter = computed(() => idFromQuery('categoria'))
// Termo aplicado (só muda no Enter ou em Buscar) e o rascunho do campo.
const searchTerm = ref('')
const searchDraft = ref('')
const statusFilter = computed<StatusFilter | undefined>(() => {
  const value = queryValue('situacao')
  return STATUS_OPTIONS.find((option) => option.value === value)?.value
})

const activeChips = computed(() => {
  const chips: { key: string; label: string; remove: () => void }[] = []
  const dropQuery = (key: string) => () => updateQuery({ [key]: undefined })
  if (activeFilter.value !== 'all') chips.push({ key: 'tipo', label: activeFilter.value === 'credit' ? 'Entradas' : 'Saídas', remove: dropQuery('tipo') })
  if (accountFilter.value !== undefined) {
    const name = accounts.value.find((account) => account.id === accountFilter.value)?.name ?? `Conta ${accountFilter.value}`
    chips.push({ key: 'conta', label: `Conta: ${name}`, remove: dropQuery('conta') })
  }
  if (statusFilter.value) {
    chips.push({ key: 'situacao', label: STATUS_OPTIONS.find((option) => option.value === statusFilter.value)!.label, remove: dropQuery('situacao') })
  }
  if (categoryFilter.value !== undefined) {
    const name = categories.value.find((category) => category.id === categoryFilter.value)?.name ?? `Categoria ${categoryFilter.value}`
    chips.push({ key: 'categoria', label: `Categoria: ${name}`, remove: dropQuery('categoria') })
  }
  if (searchTerm.value) chips.push({ key: 'busca', label: `Busca: ${searchTerm.value}`, remove: clearSearch })
  return chips
})

function monthParam(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// Cada mudança de filtro é uma entrada no histórico, para voltar/avançar.
function updateQuery(changes: Record<string, string | undefined>) {
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...route.value.query, ...changes })) {
    if (typeof value === 'string' && value !== '') query[key] = value
  }
  return router.push({ query })
}

function clearSearch() {
  searchTerm.value = ''
  searchDraft.value = ''
}
function clearFilters() {
  clearSearch()
  updateQuery({ tipo: undefined, conta: undefined, situacao: undefined, categoria: undefined })
}

onMounted(() => {
  fetchAccounts().catch(() => {})
  fetchCategories().catch(() => {})
  fetchSelectedMonth()
})

const isCompactView = ref(false)
const selectedIds = ref<number[]>([])

function fetchSelectedMonth() {
  fetchTransactions({
    year: selectedMonth.value.getFullYear(),
    month: selectedMonth.value.getMonth() + 1,
    ...(activeFilter.value !== 'all' ? { type: activeFilter.value } : {}),
    ...(accountFilter.value !== undefined ? { account_id: accountFilter.value } : {}),
    ...(statusFilter.value ? { status: statusFilter.value } : {}),
    ...(categoryFilter.value !== undefined ? { category_id: categoryFilter.value } : {}),
    ...(searchTerm.value ? { q: searchTerm.value } : {}),
  }, { progressive: true })
}

function changeMonth(offset: number) {
  const date = new Date(selectedMonth.value.getFullYear(), selectedMonth.value.getMonth() + offset, 1)
  updateQuery({ mes: monthParam(date) })
}

// A seleção não sobrevive à troca de recorte — linhas que somem da tela não
// podem continuar marcadas para uma exclusão em lote que o usuário não vê mais.
watch([monthKey, activeFilter, accountFilter, statusFilter, categoryFilter, searchTerm], () => {
  selectedIds.value = []
  fetchSelectedMonth()
})

const filteredTransactions = computed(() => {
  const term = searchTerm.value.toLocaleLowerCase('pt-BR')
  return transactions.value.filter(t =>
    t.occurred_on.startsWith(monthKey.value) &&
    (activeFilter.value === 'all' || t.transaction_type === activeFilter.value) &&
    (accountFilter.value === undefined || t.account_id === accountFilter.value) &&
    (!statusFilter.value || t.status === statusFilter.value) &&
    (categoryFilter.value === undefined || t.category_id === categoryFilter.value) &&
    (!term || t.description.toLocaleLowerCase('pt-BR').includes(term)))
})
watch(filteredTransactions, (rows: Transaction[]) => {
  const visible = new Set(rows.map(t => t.id))
  selectedIds.value = selectedIds.value.filter((id: number) => visible.has(id))
})

const groupedTransactions = computed(() => {
  const groups: Record<string, typeof transactions.value> = {}
  for (const t of filteredTransactions.value) {
    if (!groups[t.occurred_on]) groups[t.occurred_on] = []
    groups[t.occurred_on].push(t)
  }
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a))
})

function toggleSelect(id: number) {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((i: number) => i !== id)
    : [...selectedIds.value, id]
}

function selectAll() {
  selectedIds.value = filteredTransactions.value.map((t: Transaction) => t.id)
}

function clearSelection() {
  selectedIds.value = []
}

function confirmDeleteTransaction(t: typeof transactions.value[number]) {
  open('confirm-delete', {
    title: 'Excluir lançamento',
    resourceType: 'lançamento',
    itemName: `${t.description} · ${formatBRL(parseFloat(t.amount))}`,
    description: 'O lançamento será removido do período atual e os totais serão recalculados.',
    onConfirm: () => deleteTransaction(t.id),
  })
}

// Até 4 exclusões em voo por vez (PERF-08): um lote grande não vira centenas
// de DELETEs simultâneos contra a API.
const BULK_DELETE_CONCURRENCY = 4

async function deleteBulkSelected() {
  const ids = [...selectedIds.value]
  // O backend apaga as duas pontas de uma transferência num DELETE só. Com as
  // duas selecionadas, a segunda geraria outra exclusão e outro registro de
  // auditoria; cada transferência vai uma vez, e o resultado vale para as duas.
  const pairOf = new Map(transactions.value.map((t) => [t.id, t.transfer_pair_id ?? null]))
  const requestFor = new Map<number, number>()
  const firstOfPair = new Map<string, number>()
  for (const id of ids) {
    const pairId = pairOf.get(id) ?? null
    if (pairId == null) {
      requestFor.set(id, id)
      continue
    }
    if (!firstOfPair.has(pairId)) firstOfPair.set(pairId, id)
    requestFor.set(id, firstOfPair.get(pairId)!)
  }
  const requests = [...new Set(requestFor.values())]
  const results = await settleWithConcurrency(requests, BULK_DELETE_CONCURRENCY, (id) =>
    deleteTransaction(id, { silent: true }),
  )
  const failedRequests = new Set(requests.filter((_, i) => results[i].status === 'rejected'))
  const failedIds = ids.filter((id) => failedRequests.has(requestFor.get(id)!))
  const succeededCount = ids.length - failedIds.length

  // Mantém selecionados só os que falharam — dá pra tentar excluir de novo
  // sem reincluir os que já foram removidos com sucesso.
  selectedIds.value = failedIds

  if (succeededCount > 0) {
    addToast(`${succeededCount} lançamento${succeededCount !== 1 ? 's' : ''} removido${succeededCount !== 1 ? 's' : ''}`, 'ok')
  }
  if (failedIds.length > 0) {
    addToast(`Não foi possível excluir ${failedIds.length} lançamento${failedIds.length !== 1 ? 's' : ''}.`, 'alert')
  }
}

function confirmDeleteBulk() {
  const count = selectedIds.value.length
  open('confirm-delete', {
    title: `Excluir ${count} lançamentos`,
    resourceType: 'lançamentos selecionados',
    itemName: `${count} transações em lote`,
    description: 'Todas as transações selecionadas serão excluídas.',
    onConfirm: deleteBulkSelected,
  })
}
</script>

<style scoped>
.filter-pills {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  scroll-snap-type: x proximity;
  -webkit-mask-image: linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent);
  mask-image: linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent);
}

.filter-pills::-webkit-scrollbar {
  display: none;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  border-bottom: 1px solid var(--bd);
}
.filter-select { flex: 1 1 160px; max-width: 240px; }
.filter-search { display: flex; gap: 6px; max-width: 360px; }
.filter-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex-basis: 100%; }
.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding-left: 10px;
  border: 1px solid var(--blue);
  border-radius: 999px;
  background: var(--bdm);
  color: var(--blue);
  font-size: 12px;
}
.filter-chip-remove {
  min-width: 32px;
  min-height: 32px;
  background: transparent;
  border: none;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
}
@media (max-width: 768px) {
  .filter-pills { flex-basis: 100%; }
  .filter-select { max-width: none; }
  .filter-search { flex-basis: 100%; }
  .filter-chip-remove { min-width: 44px; min-height: 44px; }
  .filter-chips .bulk-link { min-height: 44px; }
  /* No celular o "Lançar" da navegação inferior é o CTA; aqui fica só o ícone. */
  .add-btn { min-width: 44px; min-height: 44px; justify-content: center; }
  .add-label { display: none; }
}

.filter-pills .pill {
  flex-shrink: 0;
  scroll-snap-align: start;
}

.tx-delete {
  width: 30px;
  height: 30px;
  border: 1px solid transparent;
  border-radius: var(--r-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: var(--t3);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, color 0.12s, border-color 0.12s, background 0.12s;
}

.bulk-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 20px;
  background: var(--bdm);
  border-bottom: 1px solid rgba(91, 155, 213, 0.28);
  font-size: 12.5px;
}

.bulk-count {
  font-weight: 600;
  color: var(--blt);
}

.bulk-link {
  background: none;
  border: none;
  color: var(--blue);
  font-size: 12px;
  cursor: pointer;
  text-decoration: underline;
  padding: 0 4px;
}

.txr {
  grid-template-columns: 24px 36px 1fr auto 30px;
  transition: background 0.1s, padding 0.1s;
}

.txr.is-selected {
  background: rgba(91, 155, 213, 0.08);
}

.txr.is-compact {
  padding: 5px 8px;
  grid-template-columns: 20px 28px 1fr auto 26px;
  gap: 8px;
}

.txr.is-compact .tx-icon {
  width: 28px !important;
  height: 28px !important;
  border-radius: 6px !important;
}

.tx-check {
  display: flex;
  align-items: center;
  justify-content: center;
}

.tx-checkbox {
  cursor: pointer;
  accent-color: var(--blue);
  width: 14px;
  height: 14px;
}

.txr:hover .tx-delete,
.tx-delete:focus-visible {
  opacity: 1;
}

.tx-delete:hover {
  color: var(--alert);
  border-color: rgba(232, 115, 90, 0.32);
  background: var(--ald);
}

@media (hover: none) {
  .tx-delete {
    opacity: 1;
  }
}

@media (max-width: 768px) {
  /* Alvo de 44 px (doc 04 §5) */
  .tx-delete {
    width: 44px;
    height: 44px;
  }
}
</style>
