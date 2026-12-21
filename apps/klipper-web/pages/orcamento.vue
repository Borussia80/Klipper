<template>
  <div>
    <!-- Sticky header -->
    <div class="budget-header" style="position:sticky;top:0;background:rgba(7,18,30,0.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--bd);padding:12px 20px;display:flex;align-items:center;gap:12px;z-index:10">
      <div>
        <h1 style="font-size:14px;font-weight:600;color:var(--t1);letter-spacing:-.015em">Orçamento</h1>
        <div style="font-size:11px;color:var(--t3)">{{ fmtMonthFull(selectedMonth) }} · {{ periodLabel }}</div>
      </div>
      <div class="budget-actions" style="margin-left:auto;display:flex;align-items:center;gap:6px">
        <button class="sel-chip" type="button" aria-label="Mês anterior" @click="changeMonth(-1)">‹</button>
        <button class="sel-chip" type="button" :aria-label="`${fmtMonthFull(selectedMonth)} — voltar ao mês atual`" @click="goToCurrentMonth">{{ fmtMonthFull(selectedMonth) }}</button>
        <button class="sel-chip" type="button" aria-label="Próximo mês" @click="changeMonth(1)">›</button>
        <button class="btn btn-g" @click="open('nova-categoria')">
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
            <line x1="5.5" y1="1" x2="5.5" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="1" y1="5.5" x2="10" y2="5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          Nova categoria
        </button>
      </div>
    </div>

    <div style="padding:0 20px 32px">
      <!-- Error banner -->
      <div v-if="error" role="alert" style="background:var(--ald);border:1px solid var(--alert);border-radius:8px;padding:10px 14px;font-size:12px;color:var(--alert);margin:16px 0">
        {{ error }}
      </div>

      <template v-if="summaryReady && !isLoading && !error">
        <!-- Hero: livre no ciclo, com barra de estouro -->
        <UiInstrumentReadout
          compact
          ratio-basis="budget"
          label="Livre no ciclo"
          :net-value="totalFree"
          :formatted-value="formatBRL(totalFree)"
          :spent-ratio="spentRatio"
          style="margin-top:20px"
        />

        <!-- Summary tiles -->
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:10px 0 20px">
          <div style="background:var(--sf);border:1px solid var(--bd2);border-radius:8px;padding:12px">
            <div class="plbl" style="margin-bottom:4px">Alocado</div>
            <div class="mono" style="font-size:18px;font-weight:500;color:var(--t1)">{{ formatBRL(totalAllocated) }}</div>
          </div>
          <div style="background:var(--sf);border:1px solid var(--bd2);border-radius:8px;padding:12px">
            <div class="plbl" style="margin-bottom:4px">Gasto</div>
            <div class="mono" style="font-size:18px;font-weight:500;color:var(--warn)">{{ formatBRL(totalSpent) }}</div>
          </div>
        </div>

        <UiBudgetCategoryCard v-for="cat in categories" :key="cat.name" v-bind="cat" />
        <UiEmptyState v-if="!categories.length" message="Nenhum orçamento para o período." />
      </template>

      <template v-else-if="!summaryReady || isLoading">
        <UiSkeletonCard v-for="n in 4" :key="n" style="margin-bottom:8px" />
      </template>

      <p v-if="reportsError" role="alert" class="page-sub">{{ reportsError }}</p>
      <template v-else-if="!reportsLoading && reimbursements.length">
        <div style="font-size:13px;font-weight:600;color:var(--t1);margin:24px 0 10px">Reembolsos</div>
        <UiReimbursementCoverageCard
          v-for="row in reimbursements"
          :key="row.category_id"
          :icon="row.category_icon"
          :name="row.category_name"
          :reimbursed-by-name="row.reimbursed_by_category_name"
          :spent="row.spent"
          :reimbursed="row.reimbursed"
          :coverage-pct="row.coverage_pct"
          :historical-avg-pct="row.historical_avg_pct"
          :months-considered="row.months_considered"
          :alert="row.alert"
          style="margin-bottom:8px"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'app' })
const { open } = useModal()
const { summary, isLoading, error, fetchSummary } = useBudgets()
const { fetchCategories } = useCategories()
const { reimbursementCoverage, fetchReimbursementCoverage, isLoading: reportsLoading, error: reportsError } = useReports()
const { formatBRL, fmtMonthFull, daysLeftInMonth } = useFormatters()

const now = new Date()
const selectedMonth = ref(new Date(now.getFullYear(), now.getMonth(), 1))
const summaryReady = ref(false)
let version = 0
const periodLabel = computed(() => {
  const current = new Date(now.getFullYear(), now.getMonth(), 1)
  if (selectedMonth.value < current) return 'Período encerrado'
  if (selectedMonth.value > current) return 'Período planejado'
  return `${daysLeftInMonth()} dias restantes`
})

onMounted(() => {
  loadMonth()
  fetchCategories()
})

async function loadMonth() {
  const request = ++version
  summaryReady.value = false
  const year = selectedMonth.value.getFullYear()
  const month = selectedMonth.value.getMonth() + 1
  fetchReimbursementCoverage(year, month)
  await fetchSummary(year, month)
  if (request === version) summaryReady.value = true
}

function changeMonth(amount: number) {
  selectedMonth.value = new Date(selectedMonth.value.getFullYear(), selectedMonth.value.getMonth() + amount, 1)
  loadMonth()
}

function goToCurrentMonth() {
  selectedMonth.value = new Date(now.getFullYear(), now.getMonth(), 1)
  loadMonth()
}

const categories = computed(() =>
  summary.value.map((row) => ({
    categoryId: row.category_id,
    icon: row.category_icon,
    name: row.category_name,
    pct: Math.round(row.pct_used),
    spent: row.spent,
    limit: row.amount_limit,
    periodLabel: periodLabel.value,
    natureza: row.natureza,
    recorrencia: row.recorrencia,
    monthsPresent: row.months_present,
    monthsTotal: row.months_total,
  }))
)

const reimbursements = computed(() => reimbursementCoverage.value?.categories ?? [])

const totalAllocated = computed(() => sumAllocated(summary.value))
const totalSpent = computed(() => sumSpent(summary.value))
const totalFree = computed(() => freeAmount(totalAllocated.value, totalSpent.value))
const spentRatio = computed(() => budgetSpentRatio(totalSpent.value, totalAllocated.value))
</script>

<style scoped>
@media (max-width: 768px) {
  .budget-header { flex-wrap: wrap; }
  .budget-actions { width: 100%; flex-wrap: wrap; }
}
</style>
