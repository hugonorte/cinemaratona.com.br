/** Encerra a sessão e leva para /login no idioma atual (chame no setup do componente). */
export function useSignOut() {
  const { logout } = useAuth()
  const localePath = useLocalePath()

  return async function signOut(): Promise<void> {
    await logout()
    await navigateTo(localePath('/login'))
  }
}
