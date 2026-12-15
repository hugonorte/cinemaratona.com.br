import type { LocationQuery } from 'vue-router'
import type { Movie } from '~/types/movie'
import { MOVIE_LIST_NAMES, MOVIE_LIST_ORDERS } from './useMovieListPath'

/** Filtro no formato da API (MovieListFilter). */
export interface MovieListFilterInput {
  list?: (typeof MOVIE_LIST_NAMES)[keyof typeof MOVIE_LIST_NAMES]
  cast_id?: string
  crew_id?: string
  genre_id?: string
  year?: number
  provider_id?: string
  country?: string
  sort?: (typeof MOVIE_LIST_ORDERS)[keyof typeof MOVIE_LIST_ORDERS]
}

interface Criterion { id: string, name: string | null }
export interface MovieListCriteria {
  list: MovieListFilterInput['list'] | null
  cast: Criterion | null
  crew: Criterion | null
  genre: Criterion | null
  year: number | null
  provider: Criterion | null
  country: string | null
  sort: MovieListFilterInput['sort'] | null
}

type ListMovie = Omit<Movie, 'runtime'>
interface ListPage { page: number, total_pages: number, results: ListMovie[], criteria?: MovieListCriteria }

const one = (v: LocationQuery[string] | undefined) => (Array.isArray(v) ? v[0] : v) ?? undefined
const ID_RE = /^\d{1,15}$/

/**
 * Critérios da URL (?ator=&diretor=&genero=&ano=&streaming=&pais=&ordem=&lista=) → filtro da
 * API. null se algum valor for inválido. Sem nenhum critério, vale a lista "em alta".
 */
export function movieListFilterFromQuery(query: LocationQuery): MovieListFilterInput | null {
  const filter: MovieListFilterInput = {}
  const ids = { ator: 'cast_id', diretor: 'crew_id', genero: 'genre_id', streaming: 'provider_id' } as const
  for (const [param, key] of Object.entries(ids)) {
    const value = one(query[param])
    if (value === undefined) continue
    if (!value || !ID_RE.test(value)) return null
    filter[key] = value
  }
  const year = one(query.ano)
  if (year !== undefined) {
    if (!year || !/^\d{4}$/.test(year)) return null
    filter.year = Number(year)
  }
  const country = one(query.pais)
  if (country !== undefined) {
    if (!country || !/^[a-z]{2}$/i.test(country)) return null
    filter.country = country.toUpperCase()
  }
  const order = one(query.ordem)
  if (order !== undefined) {
    if (!order || !(order in MOVIE_LIST_ORDERS)) return null
    filter.sort = MOVIE_LIST_ORDERS[order as keyof typeof MOVIE_LIST_ORDERS]
  }
  const list = one(query.lista)
  if (list !== undefined) {
    if (!list || !(list in MOVIE_LIST_NAMES) || Object.keys(filter).length) return null
    filter.list = MOVIE_LIST_NAMES[list as keyof typeof MOVIE_LIST_NAMES]
  }
  return Object.keys(filter).length ? filter : { list: 'POPULAR' }
}

const FIELDS = 'page total_pages results { id title overview release_date poster_path vote_average genres { id name } }'
const CRITERIA = 'criteria { list year country sort cast { id name } crew { id name } genre { id name } provider { id name } }'

/**
 * Listagem do filtro: 1ª página com os critérios (renderizada no servidor) e "ver mais"
 * (páginas seguintes, no navegador). Filtro null → 404.
 */
export async function useMovieList(filter: Ref<MovieListFilterInput | null>) {
  const { t, locale } = useI18n()
  const gql = useGraphql()

  async function fetchPage(page: number, withCriteria: boolean) {
    return gql<{ movieList: ListPage }>(
      `query MovieList($f: MovieListFilter!, $p: Int) { movieList(filter: $f, page: $p) { ${FIELDS} ${withCriteria ? CRITERIA : ''} } }`,
      { f: filter.value, p: page },
    )
  }

  const { data, status, error } = await useAsyncData(
    () => `movie-list:${JSON.stringify(filter.value)}:${locale.value}`,
    async () => {
      if (!filter.value) throw createError({ statusCode: 404, statusMessage: t('movieList.notFound') })
      const res = await fetchPage(1, true)
      if (res.data?.movieList) return res.data.movieList
      const code = res.errors[0]?.extensions?.code
      if (code === 'BAD_USER_INPUT') throw createError({ statusCode: 404, statusMessage: t('movieList.notFound') })
      // TMDB fora do ar etc.: a página abre com a mensagem de erro.
      return null
    },
  )
  if (error.value) throw createError({ ...error.value, fatal: true })

  const more = ref<ListMovie[]>([])
  const page = ref(1)
  const loadingMore = ref(false)
  watch(data, () => {
    more.value = []
    page.value = 1
  })

  const movies = computed<Movie[]>(() =>
    [...(data.value?.results ?? []), ...more.value].map(m => ({ ...m, runtime: null })),
  )
  const hasMore = computed(() => page.value < (data.value?.total_pages ?? 0))

  async function loadMore() {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const res = await fetchPage(page.value + 1, false)
      const next = res.data?.movieList
      if (next) {
        const seen = new Set(movies.value.map(m => m.id))
        more.value = [...more.value, ...next.results.filter(m => !seen.has(m.id))]
        page.value = next.page
      }
    }
    finally {
      loadingMore.value = false
    }
  }

  return {
    criteria: computed(() => data.value?.criteria ?? null),
    movies,
    loading: computed(() => status.value === 'pending'),
    failed: computed(() => status.value === 'success' && data.value === null),
    hasMore,
    loadingMore,
    loadMore,
  }
}
