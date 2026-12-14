/** Um resultado da busca de filmes (direto do TMDB, no idioma atual). */
export interface MovieSearchResult {
  id: string
  title: string
  original_title: string | null
  release_date: string | null
  poster_path: string | null
  /** Nota média no TMDB (0–10), quando a consulta pede. */
  vote_average?: number | null
}

/** Mínimo de caracteres para buscar (igual ao backend). */
export const SEARCH_MIN_CHARS = 2
const DEBOUNCE_MS = 350

/**
 * Busca de filmes por título, com espera entre as teclas (só busca quando o usuário para de
 * digitar) e "ver mais" para as próximas páginas. Respostas antigas que chegam depois de uma
 * busca nova são descartadas.
 */
export function useMovieSearch() {
  const gql = useGraphql()

  const query = ref('')
  const results = ref<MovieSearchResult[]>([])
  const page = ref(0)
  const totalPages = ref(0)
  const loading = ref(false)
  const failed = ref(false)
  /** Última busca concluída (para diferenciar "sem resultados" de "ainda não buscou"). */
  const searched = ref('')

  let timer: ReturnType<typeof setTimeout> | null = null
  let seq = 0

  const term = computed(() => query.value.trim().replace(/\s+/g, ' '))
  const tooShort = computed(() => term.value.length < SEARCH_MIN_CHARS)
  const hasMore = computed(() => page.value < totalPages.value)

  async function fetchPage(text: string, nextPage: number): Promise<void> {
    const mine = ++seq
    loading.value = true
    failed.value = false
    const res = await gql<{ searchMovies: { page: number, total_pages: number, results: MovieSearchResult[] } }>(
      `query Search($query: String!, $page: Int) {
        searchMovies(query: $query, page: $page) { page total_pages results { id title original_title release_date poster_path } }
      }`,
      { query: text, page: nextPage },
    )
    if (mine !== seq) return // chegou uma busca mais nova
    loading.value = false
    if (!res.data) {
      failed.value = true
      return
    }
    const r = res.data.searchMovies
    results.value = nextPage === 1 ? r.results : [...results.value, ...r.results.filter(x => !results.value.some(y => y.id === x.id))]
    page.value = r.page
    totalPages.value = r.total_pages
    searched.value = text
  }

  watch(term, (text) => {
    if (timer) clearTimeout(timer)
    if (text.length < SEARCH_MIN_CHARS) {
      seq++
      loading.value = false
      results.value = []
      page.value = 0
      totalPages.value = 0
      searched.value = ''
      return
    }
    timer = setTimeout(() => void fetchPage(text, 1), DEBOUNCE_MS)
  })

  async function loadMore(): Promise<void> {
    if (!loading.value && hasMore.value) await fetchPage(term.value, page.value + 1)
  }

  function reset(): void {
    query.value = ''
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { query, results, loading, failed, searched, tooShort, hasMore, loadMore, reset }
}
