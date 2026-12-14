import type { Ref } from 'vue'
import type { PageResult } from '~/types/profile'

/**
 * Lista paginada com "ver mais": a primeira página vem de useAsyncData (SSR quando a lista já
 * aparece no carregamento), as seguintes são anexadas no navegador. Trocar a chave recomeça.
 */
export function usePagedList<T>(
  key: () => string,
  fetchPage: (offset: number) => Promise<PageResult<T> | null>,
) {
  const toast = useToast()
  const { t } = useI18n()

  const { data, status, refresh } = useAsyncData(key, () => fetchPage(0))
  const extra = ref([]) as Ref<T[]>
  const extraHasMore = ref<boolean | null>(null)
  const loadingMore = ref(false)

  watch(key, () => {
    extra.value = []
    extraHasMore.value = null
  })

  const items = computed<T[]>(() => [...(data.value?.items ?? []), ...extra.value])
  const hasMore = computed(() => extraHasMore.value ?? data.value?.hasMore ?? false)
  const loading = computed(() => status.value === 'pending' || status.value === 'idle')
  const failed = computed(() => status.value === 'error' || (status.value === 'success' && data.value === null))

  async function loadMore(): Promise<void> {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const page = await fetchPage(items.value.length)
      if (!page) {
        toast.show(t('errors.INTERNAL_SERVER_ERROR'))
        return
      }
      extra.value = [...extra.value, ...page.items]
      extraHasMore.value = page.hasMore
    }
    finally {
      loadingMore.value = false
    }
  }

  /** Recarrega do começo (ex.: a lista mudou por uma ação nesta tela). */
  async function reload(): Promise<void> {
    extra.value = []
    extraHasMore.value = null
    await refresh()
  }

  return { items, hasMore, loading, loadingMore, failed, loadMore, reload }
}
