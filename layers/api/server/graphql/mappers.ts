/**
 * Tipos "pai" que os resolvers recebem (mappers do codegen): as linhas do banco ou as visões
 * montadas pelos services. Os resolvers de campo transformam esses valores no formato do schema.
 */
import type { ActivityRow, friendRecommendations, friendships, reviews, UserRow } from '../db/schema.ts'
import type { MovieListFilter } from '../services/movie-list.service.ts'
import type { MovieView } from '../services/movie.service.ts'

export type UserParent = UserRow
export type MovieParent = MovieView
export type ReviewParent = typeof reviews.$inferSelect
export type FriendshipParent = typeof friendships.$inferSelect
export type FriendRecommendationParent = typeof friendRecommendations.$inferSelect
export type ActivityParent = ActivityRow
export interface RankedMovieParent { position: number, movieId: number, rating: number | null }

/** Página da listagem genérica: o resolver de `criteria` usa o filtro já validado. */
export interface MovieListPageParent {
  page: number
  total_pages: number
  results: Array<{
    id: string
    title: string
    original_title: string | null
    overview: string | null
    release_date: string | null
    poster_path: string | null
    vote_average: number | null
    genres: Array<{ id: string, name: string }>
  }>
  filter: MovieListFilter
}
