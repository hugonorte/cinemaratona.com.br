/**
 * Sessão do usuário (estado global via useState; sem biblioteca de estado).
 * A sessão vive em cookies HttpOnly: o frontend só guarda os dados públicos do usuário.
 */
import { fromGraphqlLocale } from '../../layers/api/server/lib/locale'
import type { GraphqlLocale, Locale } from '../../layers/api/server/lib/locale'

export interface AuthUser {
  id: string
  name: string
  /** Identificador público do perfil (/perfil/{username}). */
  username: string
  locale: GraphqlLocale | null
}

export type AuthResult = { ok: true, user: AuthUser } | { ok: false, code: string }

const USER_FIELDS = 'id name username locale'

function firstErrorCode(errors: { extensions?: { code?: string } }[]): string {
  return errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'
}

export function useAuth() {
  const user = useState<AuthUser | null>('auth:user', () => null)
  const gql = useGraphql()
  // Estado do usuário em outros composables (mesmas chaves de useWatchlist e useFavorites).
  // No logout volta aos valores iniciais: clearNuxtState deixaria `undefined` e quebraria os
  // cards ainda na tela (watchlist.isSaved → ids.value.includes).
  const watchlistIds = useState<string[]>('watchlist:ids', () => [])
  const watchlistLoaded = useState('watchlist:loaded', () => false)
  const favoritesByMovie = useState<Record<string, boolean>>('favorites:byMovie', () => ({}))

  const isAuthenticated = computed(() => user.value !== null)

  /** Idioma preferido do usuário logado (null se não houver preferência). */
  const userLocale = computed<Locale | null>(() =>
    user.value?.locale ? fromGraphqlLocale(user.value.locale) : null,
  )

  async function fetchMe(): Promise<AuthUser | null> {
    const res = await gql<{ me: AuthUser | null }>(`query Me { me { ${USER_FIELDS} } }`)
    user.value = res.data?.me ?? null
    return user.value
  }

  async function login(email: string, password: string): Promise<AuthResult> {
    const res = await gql<{ login: { user: AuthUser } }>(
      `mutation Login($email: String!, $password: String!) {
        login(email: $email, password: $password) { user { ${USER_FIELDS} } }
      }`,
      { email, password },
    )
    if (!res.data?.login) return { ok: false, code: firstErrorCode(res.errors) }
    user.value = res.data.login.user
    return { ok: true, user: user.value }
  }

  async function checkUsernameAvailability(
    username: string,
  ): Promise<{ ok: true, available: boolean } | { ok: false, code: string }> {
    const res = await gql<{ checkUsernameAvailability: boolean }>(
      `query CheckUsernameAvailability($username: String!) { checkUsernameAvailability(username: $username) }`,
      { username },
    )
    if (typeof res.data?.checkUsernameAvailability !== 'boolean') {
      return { ok: false, code: firstErrorCode(res.errors) }
    }
    return { ok: true, available: res.data.checkUsernameAvailability }
  }

  /**
   * Cria a conta e já entra (a API não faz login automático no createUser).
   * `website` (honeypot) e `form_elapsed_ms` vão para a checagem anti-bot do servidor.
   */
  async function register(input: {
    name: string
    username: string
    email: string
    password: string
    password_confirmation: string
    website?: string
    form_elapsed_ms?: number
    turnstile_token?: string
  }): Promise<AuthResult> {
    const res = await gql<{ createUser: { id: string } }>(
      `mutation Register($input: RegisterInput!) { createUser(input: $input) { id } }`,
      { input },
    )
    if (!res.data?.createUser) return { ok: false, code: firstErrorCode(res.errors) }
    return login(input.email, input.password)
  }

  async function requestPasswordReset(input: {
    email: string
    turnstile_token?: string
  }): Promise<{ ok: true } | { ok: false, code: string }> {
    const res = await gql<{ requestPasswordReset: boolean }>(
      `mutation RequestPasswordReset($input: RequestPasswordResetInput!) { requestPasswordReset(input: $input) }`,
      { input },
    )
    if (!res.data?.requestPasswordReset) return { ok: false, code: firstErrorCode(res.errors) }
    return { ok: true }
  }

  async function resetPassword(input: {
    token: string
    password: string
    password_confirmation: string
  }): Promise<{ ok: true } | { ok: false, code: string, message?: string }> {
    const res = await gql<{ resetPassword: boolean }>(
      `mutation ResetPassword($input: ResetPasswordInput!) { resetPassword(input: $input) }`,
      { input },
    )
    if (!res.data?.resetPassword) {
      return { ok: false, code: firstErrorCode(res.errors), message: res.errors[0]?.message }
    }
    return { ok: true }
  }

  async function logout(): Promise<void> {
    await gql(`mutation Logout { logout }`)
    user.value = null
    watchlistIds.value = []
    watchlistLoaded.value = false
    favoritesByMovie.value = {}
    // Estado do usuário nas páginas de filme (useAsyncData).
    clearNuxtData(key => key.startsWith('movie-user:'))
  }

  return {
    user,
    isAuthenticated,
    userLocale,
    fetchMe,
    login,
    register,
    checkUsernameAvailability,
    requestPasswordReset,
    resetPassword,
    logout,
  }
}
