/** Link para a página do filme (/movie/{id do TMDB}) no idioma atual. */
export function useMoviePath() {
  const localePath = useLocalePath()
  return (id: string | number) => localePath(`/movie/${id}`)
}
