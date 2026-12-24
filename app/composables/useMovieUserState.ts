import type { Ref } from 'vue'
import type { Movie } from '~/types/movie'

export interface MovieUserReview {
  rating: number
  review: string | null
}

interface MovieUserStateData {
  watched: boolean
  listed: boolean
  favorite: boolean
  review: MovieUserReview | null
}

const EMPTY: MovieUserStateData = { watched: false, listed: false, favorite: false, review: null }

/**
 * O que o usuário logado já fez com o filme (assistido, na lista, favorito, nota/review), numa
 * consulta (SSR), e as ações da página do filme. Sem sessão, as ações pedem login.
 */
export function useMovieUserState(movie: Ref<Movie | null | undefined>) {
  const { user } = useAuth()
  const authModal = useAuthModal()
  const toast = useToast()
  const { t } = useI18n()
  const gql = useGraphql()
  const watchlist = useWatchlist()
  const favorites = useFavorites()

  const movieId = computed(() => movie.value?.id ?? '')

  const { data, status } = useAsyncData<MovieUserStateData>(
    () => `movie-user:${user.value?.id ?? 'anon'}:${movieId.value}`,
    async () => {
      if (!user.value || !movieId.value) return { ...EMPTY }
      const res = await gql<{
        watched: boolean | null
        listed: boolean | null
        favorite: boolean | null
        review: MovieUserReview | null
      }>(
        `query MovieUserState($userId: ID!, $movieId: ID!) {
          watched: checkUserWatchedMovie(user_id: $userId, movie_id: $movieId)
          listed: checkUserAddedMovieToList(user_id: $userId, movie_id: $movieId)
          favorite: checkUserFavoritedMovie(user_id: $userId, movie_id: $movieId)
          review: myReview(movie_id: $movieId) { rating review }
        }`,
        { userId: user.value.id, movieId: movieId.value },
      )
      return {
        watched: Boolean(res.data?.watched),
        listed: Boolean(res.data?.listed),
        favorite: Boolean(res.data?.favorite),
        review: res.data?.review ?? null,
      }
    },
    { default: () => ({ ...EMPTY }) },
  )

  // Mantém o marcador dos cards igual ao desta página (só no navegador, com os dados prontos).
  if (import.meta.client) {
    watch([data, status], ([state, s]) => {
      if (s === 'success' && user.value && movieId.value && state) watchlist.setSaved(movieId.value, state.listed)
    }, { immediate: true })
  }

  // Favorito: o estado global vence depois de um clique; antes disso, vale o desta página
  // (assim o HTML do servidor e a hidratação mostram o mesmo valor).
  const state = computed(() => {
    const base = data.value ?? EMPTY
    const known = movieId.value ? favorites.known(movieId.value) : undefined
    return { ...base, favorite: known ?? base.favorite }
  })

  function requireLogin(messageKey: string): boolean {
    if (user.value) return true
    toast.show(t(messageKey))
    authModal.open('login', { stayOnPage: true })
    return false
  }

  function patch(next: Partial<MovieUserStateData>) {
    data.value = { ...(data.value ?? EMPTY), ...next }
  }

  /** Chama a mutation; em erro mostra o toast traduzido e devolve false. */
  async function mutate(field: string, input: Record<string, unknown>, inputType: string): Promise<boolean> {
    const res = await gql<Record<string, unknown>>(
      `mutation MovieAction($input: ${inputType}!) { result: ${field}(input: $input) { __typename } }`,
      { input },
    )
    if (res.data?.result) return true
    toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
    return false
  }

  async function toggleWatched(): Promise<void> {
    const m = movie.value
    if (!m || !requireLogin('toast.loginToWatch')) return
    const next = !state.value.watched
    patch({ watched: next })
    const ok = await mutate(next ? 'markMovieAsWatched' : 'unmarkMovieAsWatched', { movie_id_from_api: m.id }, 'GeneralMovieInput')
    if (!ok) return patch({ watched: !next })
    toast.show(t(next ? 'toast.watched' : 'toast.unwatched', { title: m.title }))
  }

  async function toggleListed(): Promise<void> {
    const m = movie.value
    if (!m || !requireLogin('toast.loginToSave')) return
    const next = !state.value.listed
    patch({ listed: next })
    const ok = await mutate(next ? 'markMovieAsMovieToBeWatched' : 'unmarkMovieAsMovieToBeWatched', { movie_id_from_api: m.id }, 'GeneralMovieInput')
    if (!ok) return patch({ listed: !next })
    watchlist.setSaved(m.id, next)
    toast.show(t(next ? 'toast.saved' : 'toast.removedFromList', { title: m.title }))
  }

  async function toggleFavorite(): Promise<void> {
    const m = movie.value
    if (!m) return
    // Parte do valor mostrado na página, para o toggle inverter o que o usuário vê.
    if (favorites.known(m.id) === undefined) favorites.setKnown(m.id, state.value.favorite)
    const shouldMarkWatched = !state.value.favorite && !state.value.watched
    await favorites.toggle(m)
    if (shouldMarkWatched && favorites.isFavorite(m.id)) {
      patch({ watched: true })
      const ok = await mutate('markMovieAsWatched', { movie_id_from_api: m.id }, 'GeneralMovieInput')
      if (!ok) patch({ watched: false })
    }
  }

  /** Nota de 1 a 10 e review opcional (substitui a anterior). */
  async function saveReview(rating: number, review: string): Promise<boolean> {
    const m = movie.value
    if (!m || !requireLogin('toast.loginToRate')) return false
    const text = review.trim() || null
    const ok = await mutate('createReview', { movie_id_from_api: m.id, rating, review: text }, 'CreateReviewInput')
    if (!ok) return false
    patch({ review: { rating, review: text } })
    toast.show(t('toast.rated', { title: m.title, n: rating }))
    return true
  }

  return { state, isLoggedIn: computed(() => Boolean(user.value)), toggleWatched, toggleListed, toggleFavorite, saveReview, requireLogin }
}
