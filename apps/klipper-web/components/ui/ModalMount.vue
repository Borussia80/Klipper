<script setup lang="ts">
import type { Category } from '~/composables/useCategories'
import type { Account } from '~/composables/useAccounts'
import type { Transaction } from '~/composables/useTransactions'

const ModalNovoLancamento = defineAsyncComponent(() => import('~/components/ui/ModalNovoLancamento.vue'))
const ModalEditarLancamento = defineAsyncComponent(() => import('~/components/ui/ModalEditarLancamento.vue'))
const ModalNovaConta = defineAsyncComponent(() => import('~/components/ui/ModalNovaConta.vue'))
const ModalNovoAporte = defineAsyncComponent(() => import('~/components/ui/ModalNovoAporte.vue'))
const ModalNovaCategoria = defineAsyncComponent(() => import('~/components/ui/ModalNovaCategoria.vue'))
const ModalNovoMembro = defineAsyncComponent(() => import('~/components/ui/ModalNovoMembro.vue'))
const ModalEditarReembolso = defineAsyncComponent(() => import('~/components/ui/ModalEditarReembolso.vue'))
const ModalEditarCartao = defineAsyncComponent(() => import('~/components/ui/ModalEditarCartao.vue'))
const ModalConfirmDelete = defineAsyncComponent(() => import('~/components/ui/ModalConfirmDelete.vue'))
const CommandPalette = defineAsyncComponent(() => import('~/components/ui/CommandPalette.vue'))

const { activeModal, modalPayload, close } = useModal()
// Instancia somente no primeiro uso; preserva transição de saída e rascunhos.
const visited = reactive(new Set<string>())
watch(activeModal, (name: string | null) => {
  if (name) visited.add(name)
}, { immediate: true })
</script>

<template>
  <CommandPalette v-if="visited.has('command-palette')" :open="activeModal === 'command-palette'" @close="close" />
  <ModalNovoLancamento v-if="visited.has('novo-lancamento')" :open="activeModal === 'novo-lancamento'" @close="close" />
  <ModalEditarLancamento
    v-if="visited.has('editar-lancamento')" :open="activeModal === 'editar-lancamento'"
    :transaction="(modalPayload as Transaction | null)"
    @close="close"
  />
  <ModalNovaConta
    v-if="visited.has('nova-conta')" :open="activeModal === 'nova-conta'"
    :preset-tipo="(modalPayload as string | null)"
    @close="close"
  />
  <ModalNovoAporte v-if="visited.has('novo-aporte')" :open="activeModal === 'novo-aporte'" @close="close" />
  <ModalNovaCategoria v-if="visited.has('nova-categoria')" :open="activeModal === 'nova-categoria'" @close="close" />
  <ModalNovoMembro v-if="visited.has('novo-portador')" :open="activeModal === 'novo-portador'" @close="close" />
  <ModalEditarReembolso
    v-if="visited.has('editar-categoria')" :open="activeModal === 'editar-categoria'"
    :category="(modalPayload as Category | null)"
    @close="close"
  />
  <ModalEditarCartao
    v-if="visited.has('editar-cartao')" :open="activeModal === 'editar-cartao'"
    :account="(modalPayload as Account | null)"
    @close="close"
  />
  <ModalConfirmDelete
    v-if="visited.has('confirm-delete')" :open="activeModal === 'confirm-delete'"
    :payload="(modalPayload as import('~/composables/useModal').ConfirmDeletePayload | null)"
    @close="close"
  />
</template>
