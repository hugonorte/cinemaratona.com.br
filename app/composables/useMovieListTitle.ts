import type { MovieListCriteria } from './useMovieList'

const LIST_KEYS = { POPULAR: 'popular', TOP_RATED: 'topRated', NOW_PLAYING: 'nowPlaying' } as const
const SORT_KEYS = { POPULARITY: 'popularity', RATING: 'rating', NEWEST: 'newest' } as const

/**
 * Título da listagem (/filmes) a partir dos critérios: o principal vira o título
 * ("Filmes com Fulana"); os demais (e a ordem, se escolhida) viram etiquetas.
 */
export function useMovieListTitle(criteria: Ref<MovieListCriteria | null>) {
  const { t, locale } = useI18n()

  function countryName(code: string): string {
    try {
      return new Intl.DisplayNames([locale.value], { type: 'region' }).of(code) ?? code
    }
    catch {
      return code
    }
  }

  /** Cada critério presente, na ordem de prioridade para o título. */
  const parts = computed(() => {
    const c = criteria.value
    if (!c) return []
    const name = (v: { name: string | null } | null) => v?.name ?? t('movieList.unknownName')
    const list: Array<{ key: string, title: string, seoTitle: string, chip: string }> = []
    const add = (key: string, params: Record<string, unknown>) =>
      list.push({
        key,
        title: t(`movieList.title.${key}`, params),
        seoTitle: t(`movieList.seoTitle.${key}`, params),
        chip: t(`movieList.chip.${key}`, params),
      })
    if (c.list) {
      const k = LIST_KEYS[c.list]
      list.push({ key: 'list', title: t(`movieList.title.${k}`), seoTitle: t(`movieList.seoTitle.${k}`), chip: '' })
    }
    if (c.cast) add('cast', { name: name(c.cast) })
    if (c.crew) add('crew', { name: name(c.crew) })
    if (c.genre) add('genre', { name: name(c.genre) })
    if (c.provider) add('provider', { name: name(c.provider) })
    if (c.country) add('country', { name: countryName(c.country) })
    if (c.year) add('year', { year: c.year })
    return list
  })

  const title = computed(() => parts.value[0]?.title ?? t('movieList.title.default'))
  const seoTitle = computed(() => parts.value[0]?.seoTitle ?? t('movieList.seoTitle.default'))
  const seoDescription = computed(() => t('movieList.seoDescription', { title: seoTitle.value }))
  const chips = computed(() => {
    const rest = parts.value.slice(1).map(p => ({ key: p.key, label: p.chip }))
    const sort = criteria.value?.sort
    if (sort) rest.push({ key: 'sort', label: t(`movieList.sort.${SORT_KEYS[sort]}`) })
    return rest
  })

  return { title, seoTitle, seoDescription, chips }
}
