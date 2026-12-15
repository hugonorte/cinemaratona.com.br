import type { RouteLocationRaw } from 'vue-router'

/**
 * Listagem genérica de filmes (/filmes): critérios na URL, combináveis.
 *   /filmes?ator=31                 filmes com a pessoa no elenco
 *   /filmes?diretor=525             filmes dirigidos pela pessoa
 *   /filmes?genero=28&ano=2020      gênero + ano
 *   /filmes?streaming=8&pais=BR     streaming (assinatura, Brasil) + país de origem
 *   /filmes?ordem=nota              ordem: populares (padrão), nota, recentes
 *   /filmes?lista=lancamentos       lista pronta: em-alta, melhores, lancamentos (sozinha)
 */
export interface MovieListQuery {
  ator?: string
  diretor?: string
  genero?: string
  ano?: string
  streaming?: string
  pais?: string
  ordem?: MovieListOrder
  lista?: MovieListName
}

export const MOVIE_LIST_ORDERS = { populares: 'POPULARITY', nota: 'RATING', recentes: 'NEWEST' } as const
export const MOVIE_LIST_NAMES = { 'em-alta': 'POPULAR', 'melhores': 'TOP_RATED', 'lancamentos': 'NOW_PLAYING' } as const
export type MovieListOrder = keyof typeof MOVIE_LIST_ORDERS
export type MovieListName = keyof typeof MOVIE_LIST_NAMES

/** Link para a listagem no idioma atual. Ex.: movieListPath({ ator: '31' }). */
export function useMovieListPath() {
  const localePath = useLocalePath()
  return (query: MovieListQuery): RouteLocationRaw => ({ path: localePath('/filmes'), query: { ...query } })
}
