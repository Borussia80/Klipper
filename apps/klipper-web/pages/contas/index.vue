<template>
  <div>
    <!-- Sticky header -->
    <div style="position:sticky;top:0;background:rgba(7,18,30,0.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--bd);padding:12px 20px;display:flex;align-items:center;gap:12px;z-index:10">
      <div>
        <h1 style="font-size:14px;font-weight:600;color:var(--t1);letter-spacing:-.015em">Contas</h1>
        <div style="font-size:11px;color:var(--t3)">{{ accounts.length }} contas</div>
      </div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:8px">
        <UiInstrumentReadout
          compact
          :show-bar="false"
          label="Caixa disponível"
          :net-value="checkingTotal"
          :formatted-value="formatBRL(checkingTotal)"
          :spent-ratio="0"
        />
        <button class="btn btn-p" @click="open('nova-conta')">
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
            <line x1="5.5" y1="1" x2="5.5" y2="10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="1" y1="5.5" x2="10" y2="5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          Nova conta
        </button>
      </div>
    </div>

    <div style="padding:20px 20px 32px">
      <!-- Error banner -->
      <div v-if="error" role="alert" style="background:var(--ald);border:1px solid var(--alert);border-radius:8px;padding:10px 14px;font-size:12px;color:var(--alert);margin-bottom:16px">
        {{ error }}
      </div>

      <!-- Skeleton while loading (wire-up point for real data fetch) -->
      <template v-if="isLoading">
        <UiSkeletonCard v-for="n in 5" :key="n" style="margin-bottom:8px" />
      </template>

      <template v-else>
        <template v-if="checkingAccounts.length">
          <div style="font-size:10px;font-weight:600;color:var(--t3);text-transform:uppercase;letter-spacing:.1em;font-family:'Space Grotesk',monospace;margin-bottom:10px">Contas correntes</div>
          <div v-for="acc in checkingAccounts" :key="acc.id" class="ac account-row">
            <UiBankIcon :institution="acc.institution" :name="acc.name" :size="36" />
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;color:var(--t1)">{{ acc.name }}</div>
              <div style="font-size:11px;color:var(--t3)">{{ acc.institution }} · {{ acc.account_type }}</div>
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div class="mono" style="font-size:15px;font-weight:500;color:var(--t1)">{{ acc.balance === null ? 'Sem saldo nesta data' : formatBRL(parseFloat(acc.balance)) }}</div>
            </div>
            <div class="account-actions">
              <button type="button" class="btn btn-g tap-target" :aria-label="`Editar ${acc.name}`" @click="editingAccount = acc">Editar</button>
              <NuxtLink :to="`/contas/${acc.id}`" class="tap-target" style="font-size:11px;color:var(--blue)">Histórico</NuxtLink>
              <button type="button" class="tap-target" style="display:flex;align-items:center;justify-content:center;background:none;border:none;padding:2px;cursor:pointer;color:var(--t3)" :aria-label="`Excluir ${acc.name}`" @click="confirmDelete(acc)"><UiAppIcon name="trash" :size="14" /></button>
            </div>
          </div>
        </template>

        <template v-if="creditCards.length">
          <div style="font-size:10px;font-weight:600;color:var(--t3);text-transform:uppercase;letter-spacing:.1em;font-family:'Space Grotesk',monospace;margin:20px 0 10px">Cartões de crédito</div>
          <div v-for="acc in creditCards" :key="acc.id" class="ac">
            <UiBankIcon :institution="acc.institution" :name="acc.name" :size="36" />
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;color:var(--t1)">{{ acc.name }}</div>
              <div style="font-size:11px;color:var(--t3)">{{ acc.institution }}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;display:flex;align-items:center;gap:10px">
              <div class="mono" style="font-size:15px;font-weight:500;color:var(--warn)">{{ acc.balance === null ? 'Sem saldo nesta data' : formatBRL(parseFloat(acc.balance)) }}</div>
              <button
                type="button"
                class="tap-target"
                style="display:flex;align-items:center;justify-content:center;background:none;border:none;padding:2px;cursor:pointer;color:var(--t3)"
                title="Editar dados de dívida"
                aria-label="Editar dados de dívida do cartão"
                @click="open('editar-cartao', acc)"
              >
                <UiAppIcon name="settings" :size="14" />
              </button>
            </div>
          </div>
        </template>

        <template v-if="creditCards.length">
          <div style="display:flex;align-items:baseline;justify-content:space-between;margin:20px 0 10px">
            <div style="font-size:10px;font-weight:600;color:var(--t3);text-transform:uppercase;letter-spacing:.1em;font-family:'Space Grotesk',monospace">Custo do rotativo</div>
            <div v-if="debtRanking?.cards.length" class="mono" style="font-size:12px;color:var(--warn)">{{ formatBRL(debtChargesTotal) }}</div>
          </div>
          <template v-if="debtRanking?.cards.length">
            <UiDebtRankingCard
              v-for="(card, i) in debtRanking.cards"
              :key="card.account_id"
              :rank="i"
              :row="card"
              style="margin-bottom:8px"
            />
          </template>
          <UiEmptyState v-else size="sm">
            Nenhum cartão com dados de dívida preenchidos. Edite um cartão acima para informar
            saldo da fatura e juros do rotativo.
          </UiEmptyState>
        </template>

        <UiEmptyState v-if="!accounts.length" size="lg" message="Nenhuma conta cadastrada.">
          <template #actions>
            <button class="btn btn-p" @click="open('nova-conta')">Adicionar conta</button>
          </template>
        </UiEmptyState>
      </template>
    </div>
    <UiModalEditarConta :open="!!editingAccount" :account="editingAccount" @close="editingAccount = null" />
  </div>
</template>

<script setup lang="ts">
import type { Account } from '~/composables/useAccounts'

definePageMeta({ layout: 'app' })
const { open } = useModal()
const { accounts, isLoading, error, fetchAccounts, deleteAccount } = useAccounts()
const { formatBRL } = useFormatters()
const { debtRanking, fetchDebtRanking } = useReports()

onMounted(() => {
  fetchAccounts()
  fetchDebtRanking()
})

const checkingAccounts = computed(() => accounts.value.filter((a) => a.account_type !== 'credit_card'))
const creditCards = computed(() => accounts.value.filter((a) => a.account_type === 'credit_card'))
const checkingTotal = computed(() => sumCheckingBalance(checkingAccounts.value))
const debtChargesTotal = computed(() => sumDebtCharges(debtRanking.value?.cards ?? []))
const editingAccount = ref<Account | null>(null)

function confirmDelete(account: Account) {
  open('confirm-delete', {
    title: 'Excluir conta',
    resourceType: 'conta',
    itemName: account.name,
    description: `Tem certeza? A conta “${account.name}” será inativada.`,
    confirmLabel: 'Excluir conta',
    onConfirm: () => deleteAccount(account.id),
  })
}
</script>

<style scoped>
.account-actions { display: flex; align-items: center; gap: 8px; }
.account-row { cursor: default; }
.account-row:active { transform: none; }
@media (max-width: 768px) {
  .account-row { flex-wrap: wrap; }
  .account-actions { flex-basis: 100%; justify-content: flex-end; }
}
</style>
