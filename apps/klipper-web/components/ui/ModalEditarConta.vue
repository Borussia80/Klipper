<template>
  <UiBaseModal title="Editar conta" :open="open" @close="$emit('close')">
    <div>
      <label class="flbl">Nome</label>
      <input v-model="name" class="fi" type="text" aria-label="Nome da conta">
    </div>
    <div>
      <label class="flbl">Instituição</label>
      <input v-model="institution" class="fi" type="text" aria-label="Instituição financeira">
    </div>
    <div>
      <label class="flbl">Tipo</label>
      <select v-model="accountType" class="fi" aria-label="Tipo de conta">
        <option value="checking">Conta corrente</option>
        <option value="savings">Conta poupança</option>
        <option value="digital">Conta digital</option>
        <option value="investment">Conta investimento</option>
      </select>
    </div>
    <div style="margin-bottom:24px">
      <label class="flbl">Saldo inicial</label>
      <input v-model="openingBalance" class="fi" type="text" inputmode="decimal" aria-label="Saldo inicial da conta" aria-describedby="saldo-inicial-aviso">
      <p id="saldo-inicial-aviso" class="hint">
        Mudar este valor altera o saldo atual e todo o histórico da conta<template v-if="account?.opening_balance_on"> desde {{ formatFullDate(account.opening_balance_on) }}</template>.
        Registros mensais de patrimônio já salvos não mudam.
      </p>
      <p class="hint">Saldo atual, calculado com os lançamentos: <span class="mono">{{ account?.balance == null ? '—' : formatBRL(Number(account.balance)) }}</span></p>
    </div>
    <div v-if="error" role="alert" class="form-error">{{ error }}</div>
    <button class="btn btn-p" style="height:40px;width:100%" type="button" :disabled="isLoading" @click="submit">
      <span v-if="isLoading" class="btn-spinner" />
      <span v-else>Salvar conta</span>
    </button>
  </UiBaseModal>
</template>

<script setup lang="ts">
import type { Account } from '~/composables/useAccounts'

const props = defineProps<{ open: boolean; account: Account | null }>()
const emit = defineEmits<{ close: [] }>()
const { updateAccount } = useAccounts()
const { formatBRL, formatFullDate } = useFormatters()
const name = ref('')
const institution = ref('')
const accountType = ref('checking')
const openingBalance = ref('')
const error = ref<string | null>(null)
const isLoading = ref(false)

watch(() => props.account, (account: Account | null) => {
  if (!account) return
  name.value = account.name
  institution.value = account.institution ?? ''
  accountType.value = account.account_type
  openingBalance.value = Number(account.opening_balance).toString().replace('.', ',')
  error.value = null
}, { immediate: true })

async function submit() {
  if (!props.account) return
  const amount = parseBRLAmount(openingBalance.value)
  if (!name.value.trim()) error.value = 'Informe o nome da conta'
  else if (amount === null) error.value = 'Informe um saldo inicial válido'
  else error.value = null
  if (error.value) return
  isLoading.value = true
  try {
    await updateAccount(props.account.id, {
      name: name.value.trim(), institution: institution.value.trim() || null,
      account_type: accountType.value, opening_balance: amount!.toFixed(2),
    })
    emit('close')
  } catch {
    error.value = 'Não foi possível salvar. Tente novamente.'
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.fi { margin-bottom:16px; }
.hint { color:var(--t3);font-size:11px;margin:-8px 0 16px; }
.form-error { font-size:12px;color:var(--alert);margin-bottom:10px;padding:8px 12px;background:var(--ald);border-radius:var(--r); }
</style>
