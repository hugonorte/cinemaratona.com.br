/**
 * Tipos "pai" que os resolvers recebem (mappers do codegen): as linhas do banco ou as visões
 * montadas pelos services. Os resolvers de campo transformam esses valores no formato do schema.
 */
import type { ActivityRow, friendRecommendations, friendships, reviews, UserRow } from '../db/schema.ts'
import type { MovieView } from '../services/movie.service.ts'

export type UserParent = UserRow
export type MovieParent = MovieView
export type ReviewParent = typeof reviews.$inferSelect
export type FriendshipParent = typeof friendships.$inferSelect
export type FriendRecommendationParent = typeof friendRecommendations.$inferSelect
export type ActivityParent = ActivityRow
export interface RankedMovieParent { position: number, movieId: number, rating: number | null }
