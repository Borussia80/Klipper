<template>
  <div class="dash" style="max-width:1160px">
    <div class="page-head">
      <div>
        <h1 class="page-title">Painel</h1>
        <div class="page-sub">{{ dateLabel }}</div>
      </div>
      <div style="display:flex;gap:10px">
        <div class="pill" style="cursor:default">{{ currentMonthLabel(refDate) }}</div>
        <div class="pill brass sel-wrap">
          <select v-model="activeMemberId" class="fi-sel" aria-label="Filtrar por portador">
            <option :value="undefined">Todos os portadores</option>
            <option v-for="m in members" :key="m.id" :value="m.id">{{ m.name }}</option>
          </select>
          <span class="sel-caret" aria-hidden="true">▾</span>
        </div>
      </div>
    </div>

    <UiFirstSteps style="margin-bottom:20px" />

    <!-- Error banner -->
    <div v-if="dashboardError" role="alert" style="background:var(--ald);border:1px solid var(--alert);border-radius:8px;padding:10px 14px;font-size:12px;color:var(--alert);margin-bottom:16px">
      {{ dashboardError }}
    </div>

    <p v-if="activeMemberId !== undefined" class="page-sub">Saúde dos dados, dívidas e reembolsos: todos os portadores.</p>
    <UiDataHealthBanner :health="dataHealth" style="margin-bottom:20px" @corrigido="recarregar" />

    <!-- Loading skeleton -->
    <template v-if="dashboardLoading">
      <UiSkeletonCard v-for="n in 4" :key="n" style="margin-bottom:8px" />
    </template>

    <!-- Empty state -->
    <UiEmptyState v-else-if="!transactionsError && !latestDateError && !hasData" size="lg" :message="emptyMessage">
      <template #actions>
        <NuxtLink v-if="latestOccurredOn" class="btn" to="/relatorios">Ver histórico</NuxtLink>
        <NuxtLink class="btn btn-p" to="/importar">Importar extrato</NuxtLink>
      </template>
    </UiEmptyState>

    <template v-else-if="!transactionsError && !latestDateError">
      <div v-if="recuouParaUltimoMes" data-testid="mes-fallback" class="mes-fallback">
        {{ fmtMonthFull() }} ainda não tem lançamentos. Mostrando
        <strong>{{ fmtMonthFull(refDate) }}</strong>, o último mês com movimento.
      </div>

      <UiInstrumentReadout
        v-if="monthly"
        style="margin-bottom:20px"
        label="Resultado do mês · operacional"
        :net-value="netResult"
        :formatted-value="formatBRL(netResult)"
        :spent-ratio="spentRatio"
        :legs="heroLegs"
      />

      <p v-else role="status" class="page-sub">Resultado mensal indisponível.</p>

      <UiBarraMesDecorrido :year="refYear" :month="refMonth" style="margin:-10px 0 20px" />

      <UiDebtAlarmBanner
        v-if="showDebtAlarm"
        style="margin-bottom:20px"
        :row="debtRanking!.cards[0]"
      />

      <UiSkeletonCard v-if="!monthlySeries && reportsLoading" style="margin-bottom:20px" />
      <div v-if="monthlySeries" class="card" style="margin-bottom:20px">
        <div class="card-h">
          <span class="card-title">Entradas × saídas · {{ MESES_DA_SERIE }} meses</span>
          <NuxtLink class="link" to="/relatorios">Relatório →</NuxtLink>
        </div>
        <ChartsFluxoMensal :points="monthlySeries.points" />
      </div>

      <div v-if="kpiCount" class="kpi-grid" :style="{ gridTemplateColumns: `repeat(${kpiCount},1fr)` }">
        <UiKpiCard
          v-if="incomeHighlight"
          :label="incomeCategory?.name ?? 'Maior entrada do mês'"
          icon="income"
          :value="formatBRL(parseFloat(incomeHighlight.amount))"
          :chip-text="`recebido em ${formatDayMonth(incomeHighlight.occurred_on)}`"
        />
        <UiKpiCard
          v-if="fixoRow"
          label="Compromissos fixos"
          icon="home"
          :value="formatBRL(fixoRow.total)"
          :chip-text="fixoPct !== null ? `${Math.round(fixoPct * 100)}% da renda` : undefined"
          :chip-tone="commitmentTone(fixoPct)"
        />
        <UiKpiCard
          v-if="cartaoRow"
          label="Cartões & parcelas"
          icon="card"
          :value="formatBRL(cartaoRow.total)"
          :chip-text="cartaoPct !== null ? `${Math.round(cartaoPct * 100)}% da renda` : undefined"
          :chip-tone="commitmentTone(cartaoPct)"
        />
      </div>

      <div v-if="colsCount" class="cols" :style="{ gridTemplateColumns: colsCount === 2 ? '1fr 1fr' : '1fr' }">
        <div v-if="splitBars.length" class="card">
          <div class="card-h">
            <span class="card-title">Fixo × Cartão × Variável</span>
            <NuxtLink class="link" to="/orcamento">Relatório →</NuxtLink>
          </div>
          <div v-for="bar in splitBars" :key="bar.name" class="split-row">
            <span class="split-dot" :style="{ background: bar.color }"></span>
            <span class="split-name">{{ bar.name }}</span>
            <span class="split-track"><span class="f" :style="{ width: bar.pct + '%', background: bar.color }"></span></span>
            <span class="split-val mono">{{ formatBRL(bar.value) }}</span>
            <span class="split-pct mono">{{ Math.round(bar.pct) }}%</span>
          </div>
        </div>

        <div v-if="debtRanking?.cards.length" class="card">
          <div class="card-h">
            <span class="card-title">Prioridade de quitação</span>
            <NuxtLink class="link" to="/contas">Todos os cartões →</NuxtLink>
          </div>
          <UiDebtRankingCard
            v-for="(card, i) in debtRanking.cards"
            :key="card.account_id"
            :rank="i"
            :row="card"
          />
        </div>
      </div>

      <div
        v-for="row in reimbursementCoverage?.categories ?? []"
        :key="row.category_id"
        class="card"
        style="margin-bottom:14px"
      >
        <div class="card-h">
          <span class="card-title">{{ row.category_name }} · cobertura {{ row.reimbursed_by_category_name }}</span>
          <span v-if="row.coverage_pct !== null" class="chip" :class="row.alert ? 'alert' : 'ok'">
            {{ Math.round(row.coverage_pct) }}% coberto
          </span>
        </div>
        <div class="split-row">
          <span class="split-dot" style="background:var(--alert)"></span>
          <span class="split-name">Gasto no mês</span>
          <span class="split-track"><span class="f" style="width:100%;background:var(--bd-hi)"></span></span>
          <span class="split-val mono">{{ formatBRL(row.spent) }}</span>
          <span class="split-pct mono">100%</span>
        </div>
        <div class="split-row">
          <span class="split-dot" style="background:var(--ok)"></span>
          <span class="split-name">Reembolsado</span>
          <span class="split-track"><span class="f" :style="{ width: (row.coverage_pct ?? 0) + '%', background: 'var(--ok)' }"></span></span>
          <span class="split-val mono">{{ formatBRL(row.reimbursed) }}</span>
          <span class="split-pct mono">{{ row.coverage_pct !== null ? Math.round(row.coverage_pct) + '%' : '—' }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { NaturezaSplitRow } from '~/composables/useReports'
import type { ReadoutLeg } from '~/components/ui/InstrumentReadout.vue'
definePageMeta({ layout: 'app' })

const {
  transactions,
  fetchTransactions,
  fetchLatestOccurredOn,
  mutationVersion,
  error: transactionsError,
} = useTransactions()
const { members, fetchMembers, error: membersError } = useMembers()
const { formatBRL, currentMonthLabel, formatDayMonth, formatFullDate, fmtMonthFull } = useFormatters()
const {
  monthly,
  fetchMonthly,
  naturezaSplit,
  fetchNaturezaSplit,
  monthlySeries,
  fetchMonthlySeries,
  dataHealth,
  fetchDataHealth,
  debtRanking,
  fetchDebtRanking,
  reimbursementCoverage,
  fetchReimbursementCoverage,
  isLoading: reportsLoading,
  error: reportsError,
} = useReports()
const { categories, fetchCategories, error: categoriesError } = useCategories()

const monthLoading = ref(true)
let monthVersion = 0
const dashboardLoading = computed(() => monthLoading.value)
const latestDateError = ref<string | null>(null)
const dashboardError = computed(
  () => transactionsError.value || latestDateError.value || reportsError.value || categoriesError.value || membersError.value
)
const hasData = ref(false)
const legacyHighlightReady = ref(false)

// Mês corrente vazio não é o mesmo que base vazia: só sabemos a diferença
// perguntando pela última data registrada (UR-1).
const latestOccurredOn = ref<string | null>(null)

const now = new Date()
const activeMemberId = ref<number | undefined>(undefined)

// O mês do calendário não é necessariamente o mês que o usuário tem para ver:
// quem importou um extrato de jan–jun e abriu o painel em setembro encontrou a
// tela vazia. O painel recua para o último mês com movimento — e diz que recuou,
// senão junho passa por setembro.
const refDate = ref(new Date(now.getFullYear(), now.getMonth(), 1))
const refYear = computed(() => refDate.value.getFullYear())
const refMonth = computed(() => refDate.value.getMonth() + 1)
const recuouParaUltimoMes = ref(false)

// Seis meses: é o que cabe legível na largura do painel e o que basta para ver
// uma tendência. A janela maior mora no relatório, não aqui.
const MESES_DA_SERIE = 6

// Sem nenhum lançamento em lugar nenhum a mensagem original continua certa;
// com histórico em outro mês, dizer só "nenhum lançamento" faz o usuário achar
// que a importação falhou — foi o que aconteceu no primeiro uso real.
const emptyMessage = computed(() =>
  latestOccurredOn.value
    ? `Nenhum lançamento em ${fmtMonthFull(refDate.value)}. Seu histórico vai até ${formatFullDate(latestOccurredOn.value)}.`
    : 'Nenhum lançamento neste mês ainda.'
)

const dateLabel = computed(() => {
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(now)
  const full = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${full} · ciclo em andamento`
})

async function loadTransactions(version: number) {
  refDate.value = new Date(now.getFullYear(), now.getMonth(), 1)
  recuouParaUltimoMes.value = false
  hasData.value = false
  latestOccurredOn.value = null
  latestDateError.value = null
  legacyHighlightReady.value = false
  await fetchTransactions({ year: refYear.value, month: refMonth.value, member_id: activeMemberId.value }, { progressive: true, perPage: 1 })
  if (version !== monthVersion || transactionsError.value) return
  hasData.value = transactions.value.length > 0
  if (hasData.value) {
    latestOccurredOn.value = null
    return
  }

  try {
    const latest = await fetchLatestOccurredOn({ member_id: activeMemberId.value })
    if (version !== monthVersion) return
    latestOccurredOn.value = latest
  } catch {
    if (version === monthVersion) latestDateError.value = 'Erro ao localizar o mês mais recente.'
    return
  }
  if (!latestOccurredOn.value) return

  const [ano, mes] = latestOccurredOn.value.split('-').map(Number)
  if (ano === refYear.value && mes === refMonth.value) return

  refDate.value = new Date(ano, mes - 1, 1)
  recuouParaUltimoMes.value = true
  await fetchTransactions({ year: refYear.value, month: refMonth.value, member_id: activeMemberId.value }, { progressive: true, perPage: 1 })
  if (version === monthVersion && !transactionsError.value) hasData.value = transactions.value.length > 0
}

// Os recortes do mês só podem ser pedidos depois que se sabe qual é o mês.
async function loadMes() {
  const version = ++monthVersion
  monthLoading.value = true
  try {
    await loadTransactions(version)
    if (version !== monthVersion || transactionsError.value || latestDateError.value) return
    if (!hasData.value) return
    const secondary = Promise.all([
      fetchNaturezaSplit(refYear.value, refMonth.value, activeMemberId.value),
      fetchReimbursementCoverage(refYear.value, refMonth.value),
      fetchMonthlySeries(refYear.value, refMonth.value, MESES_DA_SERIE, activeMemberId.value),
    ])
    await fetchMonthly(refYear.value, refMonth.value, activeMemberId.value)
    if (version !== monthVersion) return
    monthLoading.value = false
    // ponytail: compatibilidade durante deploy escalonado da API; remover
    // quando a versão do resumo com income_highlight estiver em produção.
    if (monthly.value && monthly.value.income_highlight === undefined) {
      await fetchTransactions({ year: refYear.value, month: refMonth.value, member_id: activeMemberId.value })
      if (version === monthVersion && !transactionsError.value) legacyHighlightReady.value = true
    }
    await secondary
  } finally {
    if (version === monthVersion) monthLoading.value = false
  }
}

// Ligar os lançamentos a uma conta muda o saldo e muda a própria faixa.
function recarregar() {
  fetchDataHealth()
  loadMes()
}

onMounted(() => {
  fetchMembers()
  fetchCategories()
  loadMes()
  fetchDebtRanking()
  fetchDataHealth()
})

onUnmounted(() => { monthVersion++ })

watch([activeMemberId, mutationVersion], () => {
  loadMes()
})

function commitmentTone(pct: number | null): 'warn' | 'alert' | 'neutral' {
  if (pct === null) return 'neutral'
  if (pct >= 0.7) return 'alert'
  if (pct >= 0.4) return 'warn'
  return 'neutral'
}

const totalDebits = computed(() => monthly.value?.total_debits ?? 0)
const totalCredits = computed(() => monthly.value?.total_credits ?? 0)

const netResult = computed(() => totalCredits.value - totalDebits.value)

const spentRatio = computed(() => pctOfIncome(totalDebits.value, totalCredits.value))

const heroLegs = computed<ReadoutLeg[] | undefined>(() => {
  if (totalCredits.value <= 0 && totalDebits.value <= 0) return undefined
  return [
    { label: 'Entradas', value: formatBRL(totalCredits.value), tone: 'ok' },
    { label: 'Saídas', value: formatBRL(totalDebits.value), tone: 'sea' },
  ]
})

const showDebtAlarm = computed(() => isDebtAlarmVisible(debtRanking.value))

const incomeHighlight = computed(() => monthly.value?.income_highlight ??
  (monthly.value?.income_highlight === undefined && legacyHighlightReady.value
    ? pickIncomeHighlight(transactions.value, categories.value) : null))
const incomeCategory = computed(() => categories.value.find((c) => c.id === incomeHighlight.value?.category_id) ?? null)

const fixoRow = computed(() => naturezaSplit.value?.by_natureza.find((r: NaturezaSplitRow) => r.natureza === 'fixo' && r.total > 0) ?? null)
const cartaoRow = computed(() => naturezaSplit.value?.by_natureza.find((r: NaturezaSplitRow) => r.natureza === 'cartao_parcelamento' && r.total > 0) ?? null)

const fixoPct = computed(() => pctOfIncome(fixoRow.value?.total ?? 0, totalCredits.value))
const cartaoPct = computed(() => pctOfIncome(cartaoRow.value?.total ?? 0, totalCredits.value))

const kpiCount = computed(() => [incomeHighlight.value, fixoRow.value, cartaoRow.value].filter(Boolean).length)

const splitBars = computed(() =>
  mapNaturezaSplitToBars(
    (naturezaSplit.value?.by_natureza ?? []).filter((r: NaturezaSplitRow) => r.total > 0),
    { fixo: 'var(--sea)', cartao_parcelamento: 'var(--alert)', variavel: 'var(--brass)' }
  )
)

const colsCount = computed(() =>
  [splitBars.value.length > 0, (debtRanking.value?.cards.length ?? 0) > 0].filter(Boolean).length
)
</script>

<style scoped>
.page-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 22px; }
.page-title { font-family: 'Space Grotesk'; font-size: 22px; font-weight: 600; letter-spacing: -.01em; }
.page-sub { color: var(--t3); font-size: 13px; margin-top: 3px; }

.pill {
  background: var(--sf); border: 1px solid var(--bd); border-radius: var(--r-sm);
  padding: 7px 13px; font-size: 13px; color: var(--t2); font-weight: 500;
  display: flex; align-items: center; gap: 8px;
}
.pill.brass { border-color: var(--brass-dim); color: var(--brass); }

.sel-wrap { position: relative; }
.fi-sel {
  -webkit-appearance: none; appearance: none; background: none; border: none;
  color: inherit; font: inherit; cursor: pointer; padding-right: 16px;
}
.sel-caret { position: absolute; right: 0; top: 50%; transform: translateY(-50%); font-size: 11px; pointer-events: none; }

.mes-fallback {
  background: var(--sf); border: 1px solid var(--brass-dim); border-radius: var(--r);
  padding: 10px 14px; font-size: 12px; color: var(--t2); margin-bottom: 16px;
}
.mes-fallback strong { color: var(--brass); font-weight: 600; }

.kpi-grid { display: grid; gap: 14px; margin-bottom: 20px; }
.cols { display: grid; gap: 14px; margin-bottom: 14px; }

.card {
  background: var(--sf); border: 1px solid var(--bd); border-radius: var(--r);
  padding: 17px 18px; transition: border-color .14s;
}
.card:hover { border-color: var(--bd-hi); }
.card-h { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.card-title { font-family: 'Space Grotesk'; font-size: 15px; font-weight: 600; }
.link { color: var(--sea); font-size: 12.5px; text-decoration: none; font-weight: 500; }

.split-row { display: flex; align-items: center; gap: 12px; margin-bottom: 13px; }
.split-row:last-child { margin-bottom: 0; }
.split-dot { width: 9px; height: 9px; border-radius: 3px; flex: none; }
.split-name { font-size: 13px; color: var(--t2); width: 150px; flex: none; }
.split-track { flex: 1; height: 7px; background: var(--bg); border-radius: 4px; overflow: hidden; }
.split-track .f { height: 100%; border-radius: 4px; }
.split-val { font-size: 13px; font-weight: 600; width: 88px; text-align: right; flex: none; }
.split-pct { font-size: 12px; color: var(--t3); width: 42px; text-align: right; flex: none; }

.chip { font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 20px; font-family: 'Space Grotesk'; }
.chip.ok { background: rgba(67,197,158,0.13); color: var(--ok); }
.chip.warn { background: rgba(230,180,76,0.14); color: var(--warn); }
.chip.alert { background: rgba(232,115,90,0.14); color: var(--alert); }

@media (max-width: 920px) {
  .kpi-grid, .cols { grid-template-columns: 1fr !important; }
}

@media (max-width: 768px) {
  /* Alvo de 44 px no filtro de portador (doc 04 §5) */
  .sel-wrap { padding-top: 0; padding-bottom: 0; }
  .card-h { flex-wrap: wrap; gap: 8px; }
  .link { display: inline-flex; min-height: var(--tap); align-items: center; }
  .split-row { flex-wrap: wrap; gap: 8px; }
  .split-name { width: auto; flex: 1; }
  .split-track { flex-basis: 100%; order: 1; }
  .fi-sel { min-height: var(--tap); }
}
</style>
