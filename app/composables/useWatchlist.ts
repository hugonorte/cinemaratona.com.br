import type { Movie } from '~/types/movie'

/**
 * Lista "quero assistir" do usuário logado (estado global). Os cards só adicionam; a página do
 * filme alterna (adicionar / remover) e mantém este estado em dia com `setSaved`.
 */
export function useWatchlist() {
  const ids = useState<string[]>('watchlist:ids', () => [])
  const loaded = useState('watchlist:loaded', () => false)
  const { user } = useAuth()
  const authModal = useAuthModal()
  const toast = useToast()
  const { t } = useI18n()
  const gql = useGraphql()

  const isSaved = (movieId: string) => ids.value.includes(movieId)

  /** Carrega uma vez os IDs já salvos, para marcar os cards. */
  async function ensureLoaded(): Promise<void> {
    if (loaded.value || !user.value) return
    const res = await gql<{ getAllMoviesToBeWatched: { movies: { id: string }[] } }>(
      `query Watchlist($userId: ID!) { getAllMoviesToBeWatched(user_id: $userId) { movies { id } } }`,
      { userId: user.value.id },
    )
    ids.value = res.data?.getAllMoviesToBeWatched.movies.map(m => m.id) ?? []
    loaded.value = true
  }

  async function save(movie: Movie): Promise<void> {
    if (!user.value) {
      toast.show(t('toast.loginToSave'))
      authModal.open('login', { stayOnPage: true })
      return
    }
    if (isSaved(movie.id)) {
      toast.show(t('toast.alreadySaved', { title: movie.title }))
      return
    }
    const res = await gql<{ markMovieAsMovieToBeWatched: { movie_id: string } }>(
      `mutation Save($input: GeneralMovieInput!) { markMovieAsMovieToBeWatched(input: $input) { movie_id } }`,
      { input: { movie_id_from_api: movie.id } },
    )
    if (!res.data) {
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return
    }
    ids.value = [...ids.value, movie.id]
    toast.show(t('toast.saved', { title: movie.title }))
  }

  /** Atualiza o estado local depois de uma mudança feita em outro lugar (página do filme). */
  function setSaved(movieId: string, saved: boolean): void {
    if (saved === isSaved(movieId)) return
    ids.value = saved ? [...ids.value, movieId] : ids.value.filter(id => id !== movieId)
  }

  return { ids: readonly(ids), isSaved, ensureLoaded, save, setSaved }
}
