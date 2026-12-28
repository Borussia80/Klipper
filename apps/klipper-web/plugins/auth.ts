export default defineNuxtPlugin(async () => {
  const { token } = useApi()
  const { user, fetchCurrentUser } = useAuth()

  // Outra pessoa entrou em outra aba: recarrega para não manter na tela os
  // dados de quem estava antes.
  watch(token, (value: string | null | undefined) => {
    if (value && !isTabOwner(value)) navigateTo('/dashboard', { external: true })
  }, { immediate: true })

  if (token.value && !user.value) {
    try {
      await fetchCurrentUser()
    } catch {
      // useApi's onResponseError already clears the token and redirects
      // on a 401; any other failure just leaves the session unhydrated.
    }
  }
})
