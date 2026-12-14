import type { Movie } from '~/types/movie'

/**
 * Favoritos do usuário logado (estado global, por filme): informado pela página do filme
 * (`setKnown`); `toggle` alterna marcar / desmarcar.
 */
export function useFavorites() {
  const byMovie = useState<Record<string, boolean>>('favorites:byMovie', () => ({}))
  const { user } = useAuth()
  const authModal = useAuthModal()
  const toast = useToast()
  const { t } = useI18n()
  const gql = useGraphql()

  const isFavorite = (movieId: string) => byMovie.value[movieId] ?? false
  /** true/false se já se sabe nesta sessão; undefined se ainda não. */
  const known = (movieId: string): boolean | undefined => byMovie.value[movieId]

  function setKnown(movieId: string, favorite: boolean): void {
    byMovie.value = { ...byMovie.value, [movieId]: favorite }
  }

  async function toggle(movie: Movie): Promise<void> {
    if (!user.value) {
      toast.show(t('toast.loginToFavorite'))
      authModal.open('login', { stayOnPage: true })
      return
    }
    const next = !isFavorite(movie.id)
    byMovie.value = { ...byMovie.value, [movie.id]: next }
    const field = next ? 'markMovieAsFavorite' : 'unmarkMovieAsFavorite'
    const res = await gql<Record<string, { movie_id: string }>>(
      `mutation Favorite($input: GeneralMovieInput!) { result: ${field}(input: $input) { movie_id } }`,
      { input: { movie_id_from_api: movie.id } },
    )
    if (!res.data?.result) {
      byMovie.value = { ...byMovie.value, [movie.id]: !next }
      toast.show(t(`errors.${res.errors[0]?.extensions?.code ?? 'INTERNAL_SERVER_ERROR'}`))
      return
    }
    toast.show(t(next ? 'toast.favorited' : 'toast.unfavorited', { title: movie.title }))
  }

  return { isFavorite, known, setKnown, toggle }
}
