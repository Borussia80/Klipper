interface User {
  id: number
  email: string
  name: string | null
  own_names?: string[]
  own_cpf_mask?: string | null
}

interface AuthResponse {
  token: string
  user: User
}

interface SignUpResponse {
  user: User
}

export function useAuth() {
  const { apiFetch, token } = useApi()
  const user = useState<User | null>('auth.user', () => null)

  async function login(email: string, password: string) {
    const data = await apiFetch<AuthResponse>('/api/v1/auth/sign_in', {
      method: 'POST',
      body: { email, password },
    })
    token.value = data.token
    user.value = data.user
    // Recarrega a página ao entrar e ao sair: os dados ficam na memória da aba, e
    // quem entrasse depois veria os de quem saiu ou teve a sessão expirada.
    await navigateTo('/dashboard', { external: true })
  }

  async function signUp(email: string, password: string, name?: string) {
    return apiFetch<SignUpResponse>('/api/v1/auth/sign_up', {
      method: 'POST',
      body: { email, password, name },
    })
  }

  async function logout() {
    try {
      await apiFetch('/api/v1/users/logout', { method: 'POST' })
    } catch {
      // best-effort: revoke server-side if possible, but always clear local session
    }
    token.value = null
    user.value = null
    forgetInFlight()
    await navigateTo('/login', { external: true })
  }

  async function fetchCurrentUser() {
    user.value = await apiFetch<User>('/api/v1/users/me')
  }

  async function updateProfile(profile: Pick<User, 'name' | 'email' | 'own_names' | 'own_cpf_mask'>) {
    user.value = await apiFetch<User>('/api/v1/users/me', { method: 'PATCH', body: profile })
  }

  async function requestPasswordReset(email: string) {
    await apiFetch('/api/v1/password_resets', { method: 'POST', body: { email } })
  }

  async function confirmPasswordReset(resetToken: string, password: string, passwordConfirmation: string) {
    await apiFetch('/api/v1/password_resets', {
      method: 'PATCH',
      body: { token: resetToken, password, password_confirmation: passwordConfirmation },
    })
  }

  const isAuthenticated = computed(() => !!token.value)

  return {
    user,
    login,
    signUp,
    logout,
    fetchCurrentUser,
    updateProfile,
    requestPasswordReset,
    confirmPasswordReset,
    isAuthenticated,
  }
}
