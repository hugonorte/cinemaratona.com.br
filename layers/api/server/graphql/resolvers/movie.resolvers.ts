import { toGraphqlLocale } from '../../lib/locale.ts'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { recordActivity } from '../../services/activity.service.ts'
import { followedAmong } from '../../services/friendship.service.ts'
import { requireMovie } from '../../services/movie.service.ts'
import { isInList, listMovies, listMoviesPage, markMovie, unmarkMovie } from '../../services/watch.service.ts'
import { requireViewer } from '../context.ts'
import { badInput, forbidden, MESSAGES } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { pageSchema, parseInput, tmdbIdSchema, uuidSchema } from '../validation.ts'

export const movieResolvers: Resolvers = {
  Query: {
    // Clique no card: dados públicos de catálogo, sem autenticação.
    // movieByTmdbIdLoader aplica o fluxo da seção 8.6 (MySQL primeiro; TMDB só se faltar).
    movie: (_p, { id }, ctx) => ctx.loaders.movieByKey.load({ tmdbId: parseInput(tmdbIdSchema, id), locale: ctx.locale }),

    checkUserWatchedMovie: (_p, args, ctx) =>
      isInList('watched', parseInput(uuidSchema, args.user_id), parseInput(tmdbIdSchema, args.movie_id), ctx.viewer?.id ?? null),

    checkUserAddedMovieToList: (_p, args, ctx) =>
      isInList('toWatch', parseInput(uuidSchema, args.user_id), parseInput(tmdbIdSchema, args.movie_id), ctx.viewer?.id ?? null),

    watchedMoviesByUser: (_p, args, ctx) =>
      listMovies('watched', parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, ctx.locale),

    getAllMoviesToBeWatched: (_p, args, ctx) =>
      listMovies('toWatch', parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, ctx.locale),

    checkUserFavoritedMovie: (_p, args, ctx) =>
      isInList('favorites', parseInput(uuidSchema, args.user_id), parseInput(tmdbIdSchema, args.movie_id), ctx.viewer?.id ?? null),

    async userMovieList(_p, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const list = args.list === 'WATCHED' ? 'watched' : 'toWatch'
      const r = await listMoviesPage(list, parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, ctx.locale, page)
      return { total: r.total, movies: r.items, has_more: r.hasMore }
    },

    async favoriteMoviesByUser(_p, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await listMoviesPage('favorites', parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, ctx.locale, page)
      return { total: r.total, movies: r.items, has_more: r.hasMore }
    },
  },

  Mutation: {
    async markMovieAsWatched(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const tmdbId = parseInput(tmdbIdSchema, input.movie_id_from_api)
      const r = await markMovie('watched', viewer.id, tmdbId, ctx)
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async markMovieAsMovieToBeWatched(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const tmdbId = parseInput(tmdbIdSchema, input.movie_id_from_api)
      const r = await markMovie('toWatch', viewer.id, tmdbId, ctx)
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async markMovieAsFavorite(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const tmdbId = parseInput(tmdbIdSchema, input.movie_id_from_api)
      const r = await markMovie('favorites', viewer.id, tmdbId, ctx)
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async unmarkMovieAsWatched(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const r = await unmarkMovie('watched', viewer.id, parseInput(tmdbIdSchema, input.movie_id_from_api))
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async unmarkMovieAsMovieToBeWatched(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const r = await unmarkMovie('toWatch', viewer.id, parseInput(tmdbIdSchema, input.movie_id_from_api))
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async unmarkMovieAsFavorite(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const tmdbId = parseInput(tmdbIdSchema, input.movie_id_from_api)
      const r = await unmarkMovie('favorites', viewer.id, tmdbId)
      return { movie_id: String(r.movieId), user_id: r.userId }
    },
    async recommendMovieToFriend(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const tmdbId = parseInput(tmdbIdSchema, input.movie_id_from_api)
      const friendId = parseInput(uuidSchema, input.friend_id)
      if (friendId === viewer.id) throw badInput(MESSAGES.cannotRecommendSelf)
      const followed = await followedAmong(viewer.id, [friendId])
      if (!followed.has(friendId)) throw forbidden(MESSAGES.recommendFriendOnly)
      await requireMovie(tmdbId, ctx.locale, { ip: ctx.ip })
      await recordActivity({ userId: friendId, type: 'recommendation', movieId: tmdbId, targetUserId: viewer.id, visibility: 'private' })
      return true
    },
  },

  Movie: {
    id: m => String(m.tmdbId),
    movie_id_from_api: m => String(m.tmdbId),
    locale: m => toGraphqlLocale(m.locale),
    translation_fallback: m => m.isFallback,
    title: m => m.title,
    original_title: m => m.originalTitle,
    overview: m => m.overview,
    tagline: m => m.tagline,
    release_date: m => m.releaseDate,
    runtime: m => m.runtime,
    vote_average: m => m.voteAverage,
    vote_count: m => m.voteCount,
    original_language: m => m.originalLanguage,
    origin_country: m => m.originCountry,
    poster: m => m.posterPath,
    poster_path: m => m.posterPath,
    backdrop_path: m => m.backdropPath,
    created_at: m => m.createdAt.toISOString(),
    updated_at: m => m.updatedAt.toISOString(),
    // Elenco: a página do filme segue sem ele se o TMDB falhar ou o rate limit estourar (o
    // loader devolve null nesses casos). Uma consulta ao MySQL para a lista inteira.
    credits: async (m, _a, ctx) => {
      const credits = await ctx.loaders.creditsByMovie.load(m.tmdbId)
      if (!credits) return null
      return {
        directors: credits.directors.map(d => ({ id: String(d.id), name: d.name })),
        cast: credits.cast.map(c => ({ id: String(c.id), name: c.name, character: c.character, profile_path: c.profilePath })),
      }
    },
    streaming_br: async (m, _a, ctx) => {
      const view = await ctx.loaders.providersBrByMovie.load(m.tmdbId)
      if (!view) return null
      return {
        link: view.link,
        providers: view.flatrate.map(p => ({ id: String(p.id), name: p.name, logo_path: p.logoPath })),
      }
    },
    genres: async (m, _a, ctx) => {
      const genres = await ctx.loaders.genresByMovie.load({ tmdbId: m.tmdbId, locale: m.locale })
      return genres.map(g => ({ id: String(g.id), name: g.name }))
    },
  },
}
