import type { ProfileFriend } from '~/types/profile'

const MIN_CHARS = 2
const DEBOUNCE_MS = 300
const PAGE_SIZE = 10

/**
 * Busca de usuários para seguir (nome ou @username). Só busca quando o usuário para de digitar;
 * respostas antigas que chegam depois de uma busca nova são descartadas.
 */
export function useUserSearch() {
  const gql = useGraphql()

  const query = ref('')
  const results = ref<ProfileFriend[]>([])
  const hasMore = ref(false)
  const loading = ref(false)
  const failed = ref(false)
  /** Último termo buscado com sucesso (diferencia "sem resultados" de "ainda não buscou"). */
  const searched = ref('')

  let timer: ReturnType<typeof setTimeout> | null = null
  let seq = 0

  const term = computed(() => query.value.trim().replace(/\s+/g, ' '))
  const active = computed(() => term.value.replace(/^@/, '').length >= MIN_CHARS)

  async function fetchPage(text: string, offset: number): Promise<void> {
    const mine = ++seq
    loading.value = true
    failed.value = false
    const res = await gql<{ searchUsers: { has_more: boolean, items: ProfileFriend[] } }>(
      `query SearchUsers($query: String!, $offset: Int, $limit: Int) {
        searchUsers(query: $query, offset: $offset, limit: $limit) { has_more items { id name username followed_by_viewer } }
      }`,
      { query: text, offset, limit: PAGE_SIZE },
    )
    if (mine !== seq) return
    loading.value = false
    if (!res.data) {
      failed.value = true
      return
    }
    const page = res.data.searchUsers
    results.value = offset === 0 ? page.items : [...results.value, ...page.items]
    hasMore.value = page.has_more
    searched.value = text
  }

  watch(term, (text) => {
    if (timer) clearTimeout(timer)
    if (!active.value) {
      seq++
      loading.value = false
      results.value = []
      hasMore.value = false
      searched.value = ''
      return
    }
    timer = setTimeout(() => void fetchPage(text, 0), DEBOUNCE_MS)
  })

  async function loadMore(): Promise<void> {
    if (!loading.value && hasMore.value) await fetchPage(term.value, results.value.length)
  }

  /** Atualiza um resultado depois de seguir / deixar de seguir. */
  function setFollowed(id: string, followed: boolean): void {
    results.value = results.value.map(u => (u.id === id ? { ...u, followed_by_viewer: followed } : u))
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { query, results, hasMore, loading, failed, searched, active, loadMore, setFollowed }
}
