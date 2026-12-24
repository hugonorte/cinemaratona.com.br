import type { Ref } from 'vue'
import { MOVIE_FIELDS } from '~/types/movie'
import type { RankedMovie } from '~/types/profile'

/** Tamanho máximo do ranking (igual ao do backend). */
export const RANKING_MAX = 100

const RANKED_FIELDS = `position rating movie { ${MOVIE_FIELDS} }`

/**
 * Ranking pessoal de um usuário (ordem escolhida por ele). Leitura para todos; o dono pode
 * adicionar, remover e reordenar. Reordenar é otimista: a tela muda na hora e volta se a
 * gravação falhar.
 */
export function useRanking(userId: Ref<string>, options?: { enabled?: Ref<boolean> }) {
  const gql = useGraphql()
  const toast = useToast()
  const { t, locale } = useI18n()
  const enabled = options?.enabled

  const { data, status, execute } = useAsyncData<RankedMovie[] | null>(
    () => `profile:ranking:${userId.value}:${locale.value}`,
    async () => {
      const res = await gql<{ ranking: RankedMovie[] }>(
        `query Ranking($id: ID!) { ranking: movieRankingByUser(user_id: $id) { ${RANKED_FIELDS} } }`,
        { id: userId.value },
      )
      return res.data?.ranking ?? null
    },
    { immediate: enabled ? enabled.value : true },
  )

  if (enabled) {
    watch(enabled, (on) => {
      if (on && status.value === 'idle') execute()
    })
  }

  const items = computed<RankedMovie[]>(() => data.value ?? [])
  const loading = computed(() => status.value === 'pending' || status.value === 'idle')
  const failed = computed(() => status.value === 'error' || (status.value === 'success' && data.value === null))
  const ids = computed(() => new Set(items.value.map(i => i.movie.id)))
  const full = computed(() => items.value.length >= RANKING_MAX)

  function showError(errors: { extensions?: { code?: string } }[]) {
    toast.show(t(`errors.${errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
  }

  async function run(field: string, args: string, vars: Record<string, unknown>): Promise<boolean> {
    const res = await gql<{ ranking: RankedMovie[] }>(
      `mutation Ranking(${args}) { ranking: ${field} { ${RANKED_FIELDS} } }`,
      vars,
    )
    if (!res.data?.ranking) {
      showError(res.errors)
      return false
    }
    data.value = res.data.ranking
    return true
  }

  async function add(movie: { id: string, title: string }): Promise<boolean> {
    const ok = await run('addMovieToRanking(input: $input)', '$input: GeneralMovieInput!', { input: { movie_id_from_api: movie.id } })
    if (ok) toast.show(t('profile.ranking.added', { title: movie.title, n: items.value.length }))
    return ok
  }

  async function remove(movie: { id: string, title: string }): Promise<void> {
    const ok = await run('removeMovieFromRanking(input: $input)', '$input: GeneralMovieInput!', { input: { movie_id_from_api: movie.id } })
    if (ok) toast.show(t('profile.ranking.removed', { title: movie.title }))
  }

  /** Move o item de `from` para `to` (índices) e grava a nova ordem. */
  async function move(from: number, to: number): Promise<boolean> {
    const list = [...items.value]
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return false
    const [moved] = list.splice(from, 1)
    list.splice(to, 0, moved!)
    const previous = data.value
    data.value = list.map((item, i) => ({ ...item, position: i + 1 }))
    const ok = await run('reorderMovieRanking(movie_ids: $ids)', '$ids: [ID!]!', { ids: list.map(i => i.movie.id) })
    if (!ok) data.value = previous
    return ok
  }

  return { items, loading, failed, ids, full, add, remove, move }
}
