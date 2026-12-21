<script setup lang="ts">
// O foco sai da navegação ao finalizar a transição, sem interromper modais.
const { activeModal } = useModal()
useNuxtApp().hook('page:transition:finish', () => {
  if (activeModal.value) return
  const heading = document.querySelector<HTMLElement>('main h1, [role="main"] h1')
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
})
</script>

<template>
  <!-- Fora do NuxtLayout: o login não usa o layout do app, e é justamente lá
       que o primeiro acesso encontra a API dormindo. -->
  <LayoutServerWakingNotice />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
