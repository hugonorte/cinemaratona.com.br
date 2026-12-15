/**
 * Descoberta de filmes direto do TMDB (sem gravar os filmes): busca por título, Dica rápida,
 * gêneros e as listas da home.
 */
import { z } from 'zod'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { QUICK_TIP_MIN_VOTE_AVERAGE, QUICK_TIP_MIN_VOTE_COUNT, QUICK_TIP_PROVIDER_IDS } from '../../lib/streaming.ts'
import { getHomeList } from '../../services/home-list.service.ts'
import { listGenres } from '../../services/movie.service.ts'
import { getRelatedMovies } from '../../services/related.service.ts'
import { discoverMovies, searchMovies } from '../../services/tmdb.service.ts'
import type { TmdbSearchPage } from '../../services/tmdb.service.ts'
import { MESSAGES, tmdbUnavailable } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { parseInput, tmdbIdSchema } from '../validation.ts'

const searchSchema = z.object({
  query: z.string().transform(v => v.trim().replace(/\s+/g, ' ')).refine(v => v.length >= 2 && v.length <= 100, MESSAGES.invalidSearch),
  // O TMDB aceita no máximo 500 páginas.
  page: z.number().int().min(1).max(500).nullish().transform(v => v ?? 1),
})

const quickTipSchema = z.object({
  genreId: z.union([z.string(), z.number()]).transform(Number).refine(v => Number.isInteger(v) && v > 0 && v < 1e9, MESSAGES.invalidGenre),
  providerId: z.union([z.string(), z.number()]).transform(Number).refine(v => QUICK_TIP_PROVIDER_IDS.includes(v), MESSAGES.invalidProvider),
  page: z.number().int().min(1).max(500).nullish().transform(v => v ?? 1),
})

/** Resultado do TMDB (busca ou descoberta) no formato do schema. */
function toSearchPage(result: TmdbSearchPage) {
  return {
    page: result.page,
    total_pages: result.totalPages,
    results: result.results.map(r => ({
      id: String(r.id),
      title: r.title?.trim() || r.original_title?.trim() || `TMDB ${r.id}`,
      original_title: r.original_title?.trim() || null,
      release_date: r.release_date && /^\d{4}-\d{2}-\d{2}$/.test(r.release_date) ? r.release_date : null,
      poster_path: r.poster_path ?? null,
      vote_average: typeof r.vote_average === 'number' ? r.vote_average : null,
    })),
  }
}

export const discoveryResolvers: Resolvers = {
  Query: {
    async searchMovies(_p, args, ctx) {
      const { query, page } = parseInput(searchSchema, { query: args.query, page: args.page })
      await enforceRateLimit('tmdbSearchIp', ctx.ip)
      const result = await searchMovies(query, ctx.locale, page)
      if (!result) throw tmdbUnavailable()
      return toSearchPage(result)
    },

    async homeMovies(_p, args, ctx) {
      const items = await getHomeList(args.list === 'TOP_RATED' ? 'top_rated' : 'popular', ctx.locale)
      const names = await ctx.loaders.genreNamesByLocale.load(ctx.locale)
      return items.map(m => ({
        id: String(m.id),
        title: m.title,
        original_title: m.originalTitle,
        overview: m.overview,
        release_date: m.releaseDate,
        poster_path: m.posterPath,
        vote_average: m.voteAverage,
        genres: m.genreIds.filter(id => names.has(id)).map(id => ({ id: String(id), name: names.get(id)! })),
      }))
    },

    movieGenres: async (_p, _a, ctx) => (await listGenres(ctx.locale)).map(g => ({ id: String(g.id), name: g.name })),

    async relatedMovies(_p, args, ctx) {
      const movieId = parseInput(tmdbIdSchema, args.movie_id)
      const items = await getRelatedMovies(movieId, ctx.locale, { ip: ctx.ip })
      return items.map(m => ({
        id: String(m.id),
        title: m.title,
        original_title: m.originalTitle,
        release_date: m.releaseDate,
        poster_path: m.posterPath,
        vote_average: m.voteAverage,
      }))
    },

    async quickTip(_p, args, ctx) {
      const input = parseInput(quickTipSchema, { genreId: args.genre_id, providerId: args.provider_id, page: args.page })
      await enforceRateLimit('tmdbSearchIp', ctx.ip)
      const result = await discoverMovies(
        { genreId: input.genreId, providerId: input.providerId, minVoteAverage: QUICK_TIP_MIN_VOTE_AVERAGE, minVoteCount: QUICK_TIP_MIN_VOTE_COUNT },
        ctx.locale,
        input.page,
      )
      if (!result) throw tmdbUnavailable()
      return toSearchPage(result)
    },
  },
}
