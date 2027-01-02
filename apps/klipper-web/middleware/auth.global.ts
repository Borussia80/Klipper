const PUBLIC_ROUTES = ['/login', '/onboarding', '/esqueci-senha', '/redefinir-senha']

// Acordada, a API responde bem antes disto.
const OPENING_WAIT = 1_500

export default defineNuxtRouteMiddleware(async (to) => {
  const token = useCookie('klipper_token')

  if (!token.value && !PUBLIC_ROUTES.includes(to.path)) {
    const nuxtApp = useNuxtApp()
    const router = useRouter()
    const restored = useAuth().restoreSession().then(() => true, () => false)

    // Na abertura, o Nuxt só monta o app depois desta resposta. Com a API
    // dormindo, mostra o login e segue tentando; fora da abertura, a página
    // atual continua na tela e dá para esperar.
    const ready = nuxtApp.isHydrating
      ? await Promise.race([restored, new Promise<null>((resolve) => setTimeout(resolve, OPENING_WAIT, null))])
      : await restored

    if (ready === null) {
      void restored.then((ok) => {
        if (ok && router.currentRoute.value.path === '/login') {
          return nuxtApp.runWithContext(() => navigateTo(to.fullPath))
        }
      })
    }
    if (!ready) return navigateTo('/login')
  }

  if (token.value && to.path === '/login') {
    return navigateTo('/dashboard')
  }
})
