/**
 * Descoberta de filmes direto do TMDB (sem gravar os filmes): busca por título, Dica rápida,
 * gêneros e as listas da home.
 */
import { z } from 'zod'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { QUICK_TIP_MIN_VOTE_AVERAGE, QUICK_TIP_MIN_VOTE_COUNT, QUICK_TIP_PROVIDER_IDS, QUICK_TIP_PROVIDERS } from '../../lib/streaming.ts'
import { createTtlCache } from '../../lib/ttl-cache.ts'
import { getHomeList } from '../../services/home-list.service.ts'
import { getMovieListPage } from '../../services/movie-list.service.ts'
import type { MovieListFilter, MovieListKind, MovieListSort } from '../../services/movie-list.service.ts'
import { listGenres } from '../../services/movie.service.ts'
import { getRelatedMovies } from '../../services/related.service.ts'
import { discoverMovies, fetchPersonName, searchMovies } from '../../services/tmdb.service.ts'
import type { TmdbSearchPage } from '../../services/tmdb.service.ts'
import { MESSAGES, tmdbUnavailable } from '../errors.ts'
import type { MovieListKind as GqlListKind, MovieListSort as GqlListSort, Resolvers } from '../generated/resolvers-types.ts'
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

const LIST_KIND: Record<GqlListKind, MovieListKind> = { POPULAR: 'popular', TOP_RATED: 'top_rated', NOW_PLAYING: 'now_playing' }
const LIST_SORT: Record<GqlListSort, MovieListSort> = { POPULARITY: 'popularity', RATING: 'rating', NEWEST: 'newest' }
const invert = <K extends string, V extends string>(m: Record<K, V>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<V, K>
const LIST_KIND_GQL = invert(LIST_KIND)
const LIST_SORT_GQL = invert(LIST_SORT)

const optionalTmdbId = tmdbIdSchema.nullish().transform(v => v ?? undefined)
const movieListSchema = z.object({
  filter: z.object({
    list: z.enum(['POPULAR', 'TOP_RATED', 'NOW_PLAYING']).nullish().transform(v => (v ? LIST_KIND[v] : undefined)),
    castId: optionalTmdbId,
    crewId: optionalTmdbId,
    genreId: optionalTmdbId,
    year: z.number().int().min(1874, 'Ano inválido.').max(new Date().getUTCFullYear() + 5, 'Ano inválido.').nullish().transform(v => v ?? undefined),
    providerId: optionalTmdbId,
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'País inválido.').nullish().transform(v => v ?? undefined),
    sort: z.enum(['POPULARITY', 'RATING', 'NEWEST']).nullish().transform(v => (v ? LIST_SORT[v] : undefined)),
  }),
  page: z.number().int().min(1).max(500).nullish().transform(v => v ?? 1),
})

/** Cache em memória para páginas públicas de descoberta (sem usar Redis, regra da seção 3). */
const discoveryCache = createTtlCache<string, TmdbSearchPage>({ max: 500, ttlMs: 10 * 60 * 1000 })

export function resetDiscoveryCache(): void {
  discoveryCache.reset()
}

function movieListCacheKey(filter: MovieListFilter, locale: string, page: number): string {
  const normalized = Object.keys(filter)
    .sort()
    .map(k => `${k}=${filter[k as keyof MovieListFilter]}`)
    .join('&')
  return `list:${locale}:${page}:${normalized}`
}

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

    async movieList(_p, args, ctx) {
      const f = args.filter
      const { filter: parsed, page } = parseInput(movieListSchema, {
        filter: {
          list: f.list,
          castId: f.cast_id,
          crewId: f.crew_id,
          genreId: f.genre_id,
          year: f.year,
          providerId: f.provider_id,
          country: f.country,
          sort: f.sort,
        },
        page: args.page,
      })
      // Sem as chaves vazias: "lista pronta + outro critério" olha só o que veio.
      const filter = Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined)) as MovieListFilter
      const cacheKey = movieListCacheKey(filter, ctx.locale, page)
      let result = discoveryCache.get(cacheKey) ?? null
      if (!result) {
        await enforceRateLimit('tmdbSearchIp', ctx.ip)
        result = await getMovieListPage(filter, ctx.locale, page)
        if (!result) throw tmdbUnavailable()
        discoveryCache.set(cacheKey, result)
      }
      const names = await ctx.loaders.genreNamesByLocale.load(ctx.locale)
      return {
        ...toSearchPage(result),
        results: result.results.map(r => ({
          ...toSearchPage({ page: 1, totalPages: 1, results: [r] }).results[0]!,
          overview: r.overview?.trim() || null,
          genres: (r.genre_ids ?? []).filter(id => names.has(id)).map(id => ({ id: String(id), name: names.get(id)! })),
        })),
        filter,
      }
    },

    async quickTip(_p, args, ctx) {
      const input = parseInput(quickTipSchema, { genreId: args.genre_id, providerId: args.provider_id, page: args.page })
      const cacheKey = `tip:${ctx.locale}:${input.page}:${input.genreId}:${input.providerId}`
      let result = discoveryCache.get(cacheKey) ?? null
      if (!result) {
        await enforceRateLimit('tmdbSearchIp', ctx.ip)
        result = await discoverMovies(
          { genreId: input.genreId, providerId: input.providerId, minVoteAverage: QUICK_TIP_MIN_VOTE_AVERAGE, minVoteCount: QUICK_TIP_MIN_VOTE_COUNT },
          ctx.locale,
          input.page,
        )
        if (!result) throw tmdbUnavailable()
        discoveryCache.set(cacheKey, result)
      }
      return toSearchPage(result)
    },
  },

  MovieListPage: {
    /** Nomes no idioma da requisição: pessoas no TMDB, gênero no MySQL, streaming na lista fixa. */
    async criteria(parent, _a, ctx) {
      const f = parent.filter
      const person = async (id?: number) => (id ? { id: String(id), name: await fetchPersonName(id, ctx.locale) } : null)
      const [cast, crew, genreNames] = await Promise.all([
        person(f.castId),
        person(f.crewId),
        f.genreId ? ctx.loaders.genreNamesByLocale.load(ctx.locale) : null,
      ])
      return {
        list: f.list ? LIST_KIND_GQL[f.list] : null,
        cast,
        crew,
        genre: f.genreId ? { id: String(f.genreId), name: genreNames?.get(f.genreId) ?? null } : null,
        year: f.year ?? null,
        provider: f.providerId
          ? { id: String(f.providerId), name: QUICK_TIP_PROVIDERS.find(p => p.id === f.providerId)?.name ?? null }
          : null,
        country: f.country ?? null,
        sort: f.sort ? LIST_SORT_GQL[f.sort] : null,
      }
    },
  },
}
