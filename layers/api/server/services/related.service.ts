/**
 * "Filmes relacionados" da página do filme: RELATED_MAX filmes, preenchidos nesta ordem até
 * completar (sem repetir e sem o próprio filme):
 *   1. do ator principal (1º do elenco);
 *   2. do(s) diretor(es);
 *   3. do segundo ator principal;
 *   4. do(s) mesmo(s) gênero(s), na ordem do TMDB.
 * Cada passo é uma chamada a `/discover/movie` (mais populares primeiro), feita só se ainda
 * faltar filme. O resultado fica no MySQL (tabela tmdb_lists, chave `related:{id}`) por idioma
 * e é renovado depois de TMDB_LISTS_TTL_SECONDS; se o TMDB falhar, vale o último gravado.
 */
import { and, asc, eq } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { movieGenres, tmdbLists } from '../db/schema.ts'
import { AppError } from '../graphql/errors.ts'
import { getEnv } from '../lib/env.ts'
import type { Locale } from '../lib/locale.ts'
import { enforceRateLimit } from '../lib/ratelimit.ts'
import { getMovieCredits } from './movie.service.ts'
import type { CreditsView } from './movie.mapping.ts'
import { discoverRelated } from './tmdb.service.ts'
import type { TmdbRelatedFilter, TmdbSearchResult } from './tmdb.service.ts'

export const RELATED_MAX = 4

export interface RelatedMovie {
  id: number
  title: string
  originalTitle: string | null
  releaseDate: string | null
  posterPath: string | null
  voteAverage: number | null
}

const trimmed = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null)

function toRelated(r: TmdbSearchResult): RelatedMovie {
  return {
    id: r.id,
    title: trimmed(r.title) ?? trimmed(r.original_title) ?? `TMDB ${r.id}`,
    originalTitle: trimmed(r.original_title),
    releaseDate: r.release_date && /^\d{4}-\d{2}-\d{2}$/.test(r.release_date) ? r.release_date : null,
    posterPath: r.poster_path ?? null,
    voteAverage: typeof r.vote_average === 'number' ? r.vote_average : null,
  }
}

/** Os filtros, na ordem da regra de negócio (pessoas/gêneros que faltarem são pulados). */
export function relatedFilters(credits: CreditsView | null, genreIds: readonly number[]): TmdbRelatedFilter[] {
  const filters: TmdbRelatedFilter[] = []
  const [first, second] = credits?.cast ?? []
  if (first) filters.push({ withCast: first.id })
  for (const d of credits?.directors ?? []) filters.push({ withCrew: d.id })
  if (second) filters.push({ withCast: second.id })
  for (const g of genreIds) filters.push({ withGenre: g })
  return filters
}

/**
 * Percorre os filtros até ter `max` filmes distintos (sem `excludeId`). `fetch` devolve null se
 * o TMDB falhar: nesse caso o resultado é null (para não gravar uma lista incompleta).
 */
export async function fillRelated(
  filters: readonly TmdbRelatedFilter[],
  excludeId: number,
  fetch: (filter: TmdbRelatedFilter) => Promise<TmdbSearchResult[] | null>,
  max = RELATED_MAX,
): Promise<RelatedMovie[] | null> {
  const picked = new Map<number, RelatedMovie>()
  for (const filter of filters) {
    if (picked.size >= max) break
    const results = await fetch(filter)
    if (!results) return null
    for (const r of results) {
      if (picked.size >= max) break
      if (r.id === excludeId || picked.has(r.id)) continue
      picked.set(r.id, toRelated(r))
    }
  }
  return [...picked.values()]
}

function parseItems(json: string): RelatedMovie[] | null {
  try {
    const value = JSON.parse(json) as RelatedMovie[]
    return Array.isArray(value) ? value : null
  }
  catch {
    return null
  }
}

async function movieGenreIds(tmdbId: number): Promise<number[]> {
  const rows = await getDb()
    .select({ genreId: movieGenres.genreId })
    .from(movieGenres)
    .where(eq(movieGenres.movieId, tmdbId))
    .orderBy(asc(movieGenres.position))
  return rows.map(r => r.genreId)
}

/**
 * Relacionados de um filme já gravado no MySQL (a página do filme o grava antes). Filme
 * desconhecido → lista vazia, sem chamar o TMDB.
 */
export async function getRelatedMovies(tmdbId: number, locale: Locale, opts: { ip: string }): Promise<RelatedMovie[]> {
  const listKey = `related:${tmdbId}`
  const where = and(eq(tmdbLists.listKey, listKey), eq(tmdbLists.locale, locale))
  const [row] = await getDb().select().from(tmdbLists).where(where).limit(1)
  const stored = row ? parseItems(row.itemsJson) : null
  const fresh = row && Date.now() - row.fetchedAt.getTime() < getEnv().TMDB_LISTS_TTL_SECONDS * 1000
  if (stored && fresh) return stored

  const [credits, genreIds] = await Promise.all([getMovieCredits(tmdbId, opts), movieGenreIds(tmdbId)])
  const filters = relatedFilters(credits, genreIds)
  if (filters.length === 0) return stored ?? []

  try {
    await enforceRateLimit('tmdbFetchIp', opts.ip)
  }
  catch (error) {
    if (error instanceof AppError && error.code === 'RATE_LIMITED') return stored ?? []
    throw error
  }

  const items = await fillRelated(filters, tmdbId, filter => discoverRelated(filter, locale))
  if (!items) return stored ?? []
  const now = new Date()
  const itemsJson = JSON.stringify(items)
  await getDb()
    .insert(tmdbLists)
    .values({ listKey, locale, itemsJson, fetchedAt: now })
    .onDuplicateKeyUpdate({ set: { itemsJson, fetchedAt: now } })
  return items
}
