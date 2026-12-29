// Quem está usando esta aba. As abas do navegador dividem os cookies: quando
// outra pessoa entra em outra aba, o token desta passa a ser o dela, mas a tela
// e a memória continuam com os dados de quem estava antes.
//
// Fica no módulo, como em `singleFlight`: vale até a página ser recarregada, o
// que acontece em toda entrada e saída.
let owner: number | undefined

function userIdOf(token: string): number | undefined {
  try {
    const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).user_id
  } catch {
    return undefined
  }
}

// O primeiro token define o dono da aba. Token ilegível não decide nada aqui:
// quem valida é a API.
export function isTabOwner(token: string): boolean {
  const id = userIdOf(token)
  if (id === undefined) return true
  owner ??= id
  return id === owner
}
