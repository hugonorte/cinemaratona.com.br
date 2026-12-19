/** URL completa de uma imagem do TMDB a partir do caminho relativo devolvido pela API. */
export function useTmdbImage() {
  const base = useRuntimeConfig().public.tmdbImageBase

  return function tmdbImage(path: string | null | undefined, size: 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' = 'w342'): string | null {
    return path ? `${base}/${size}${path}` : null
  }
}
