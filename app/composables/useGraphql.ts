/**
 * Cliente GraphQL mínimo do frontend (mesma origem, cookies HttpOnly).
 * - Sempre envia o header anti-CSRF e o idioma atual (X-Locale).
 * - No SSR, repassa os cookies da requisição (o middleware de sessão já renovou os tokens).
 * - O navegador nunca lê nem guarda tokens: o `access_token` do corpo é ignorado.
 */
export interface GraphqlError {
  message: string
  extensions?: { code?: string, [key: string]: unknown }
}

export interface GraphqlResult<T> {
  data: T | null
  errors: GraphqlError[]
  status: number
}

export const SSR_FORWARDED_HEADERS = [
  'cookie',
  'accept-language',
  'x-forwarded-for',
  'cf-connecting-ip',
  'x-origin-verify',
] as const

export function useGraphql() {
  // $i18n (e não useI18n) para funcionar também em plugins e middlewares, fora de setup().
  const { locale } = useNuxtApp().$i18n
  const forwarded = import.meta.server
    ? useRequestHeaders([...SSR_FORWARDED_HEADERS])
    : {}

  return async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<GraphqlResult<T>> {
    const res = await $fetch.raw<{ data?: T, errors?: GraphqlError[] }>('/api/graphql', {
      method: 'POST',
      body: { query, variables },
      headers: {
        ...forwarded,
        'x-requested-with': 'cinemaratona',
        'x-locale': locale.value,
      },
      ignoreResponseError: true,
    })
    return { data: res._data?.data ?? null, errors: res._data?.errors ?? [], status: res.status }
  }
}
