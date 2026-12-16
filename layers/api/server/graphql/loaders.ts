import DataLoader from 'dataloader'
import type { friendRecommendations, friendships, UserRow } from '../db/schema.ts'
import type { Locale } from '../lib/locale.ts'
import { genresForMovies, getMoviesCredits, getMoviesProvidersBr, listGenres, loadMovies } from '../services/movie.service.ts'
import type { CreditsView, ProvidersBrView } from '../services/movie.mapping.ts'
import type { GenreView, MovieView } from '../services/movie.service.ts'
import {
  followedAmong,
  followerCounts,
  followingCounts,
  friendsOfUsers,
  pendingReceivedByUsers,
  pendingSentByUsers,
  recommendationsByUsers,
} from '../services/friendship.service.ts'
import { likeCounts, likedAmong } from '../services/review.service.ts'
import { findUsersByIds } from '../services/user.service.ts'

type FriendshipRow = typeof friendships.$inferSelect
type RecommendationRow = typeof friendRecommendations.$inferSelect

interface MovieKey { tmdbId: number, locale: Locale }
const movieKey = (k: MovieKey) => `${k.tmdbId}|${k.locale}`

/** Um conjunto de loaders POR REQUISIÇÃO: nenhuma consulta ao banco dentro de laço. */
export function createLoaders(opts: { ip: string, viewerId?: string | null } = { ip: 'unknown' }) {
  return {
    /** movieByTmdbIdLoader: chave (tmdbId, locale); uma consulta com JOIN para todos os IDs. */
    movieByKey: new DataLoader<MovieKey, MovieView, string>(
      keys => loadMovies(keys, opts),
      { cacheKeyFn: movieKey },
    ),
    /** genresByMovieLoader: chave (tmdbId, locale); uma consulta movie_genres + genre_translations. */
    genresByMovie: new DataLoader<MovieKey, GenreView[], string>(async (keys) => {
      const map = await genresForMovies(keys)
      return keys.map(k => map.get(movieKey(k)) ?? [])
    }, { cacheKeyFn: movieKey }),
    /** Streamings do Brasil por filme: uma consulta ao MySQL para a página inteira. */
    providersBrByMovie: new DataLoader<number, ProvidersBrView | null>(async (ids) => {
      const map = await getMoviesProvidersBr(ids, opts)
      return ids.map(id => map.get(id) ?? null)
    }),
    /** Créditos (direção e elenco) por filme: uma consulta ao MySQL para a lista inteira. */
    creditsByMovie: new DataLoader<number, CreditsView | null>(async (ids) => {
      const map = await getMoviesCredits(ids, opts)
      return ids.map(id => map.get(id) ?? null)
    }),
    /** Nomes dos gêneros por idioma (todos de uma vez; para as listas da home). */
    genreNamesByLocale: new DataLoader<Locale, Map<number, string>>(async (locales) => {
      return Promise.all(locales.map(async locale => new Map((await listGenres(locale)).map(g => [g.id, g.name]))))
    }),
    userById: new DataLoader<string, UserRow | null>(async (ids) => {
      const rows = await findUsersByIds(ids)
      const byId = new Map(rows.map(r => [r.id, r]))
      return ids.map(id => byId.get(id) ?? null)
    }),
    friendsByUser: new DataLoader<string, UserRow[]>(async (ids) => {
      const map = await friendsOfUsers(ids)
      return ids.map(id => map.get(id) ?? [])
    }),
    followingCountByUser: new DataLoader<string, number>(async (ids) => {
      const map = await followingCounts(ids)
      return ids.map(id => map.get(id) ?? 0)
    }),
    followerCountByUser: new DataLoader<string, number>(async (ids) => {
      const map = await followerCounts(ids)
      return ids.map(id => map.get(id) ?? 0)
    }),
    /** true se o usuário da requisição segue o usuário da chave. */
    followedByViewer: new DataLoader<string, boolean>(async (ids) => {
      if (!opts.viewerId) return ids.map(() => false)
      const followed = await followedAmong(opts.viewerId, ids)
      return ids.map(id => followed.has(id))
    }),
    likeCountByReview: new DataLoader<string, number>(async (ids) => {
      const map = await likeCounts(ids)
      return ids.map(id => map.get(id) ?? 0)
    }),
    /** true se o usuário da requisição curtiu a review da chave. */
    likedByViewer: new DataLoader<string, boolean>(async (ids) => {
      if (!opts.viewerId) return ids.map(() => false)
      const liked = await likedAmong(opts.viewerId, ids)
      return ids.map(id => liked.has(id))
    }),
    pendingSentByUser: new DataLoader<string, FriendshipRow[]>(async (ids) => {
      const map = await pendingSentByUsers(ids)
      return ids.map(id => map.get(id) ?? [])
    }),
    pendingReceivedByUser: new DataLoader<string, FriendshipRow[]>(async (ids) => {
      const map = await pendingReceivedByUsers(ids)
      return ids.map(id => map.get(id) ?? [])
    }),
    recommendationsByUser: new DataLoader<string, RecommendationRow[]>(async (ids) => {
      const map = await recommendationsByUsers(ids)
      return ids.map(id => map.get(id) ?? [])
    }),
  }
}

export type Loaders = ReturnType<typeof createLoaders>
