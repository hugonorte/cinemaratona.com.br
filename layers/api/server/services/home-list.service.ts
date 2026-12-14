/**
 * Listas da home ("Filmes que estão em alta" = popular, "Filmes Preferidos dos Usuários" =
 * top_rated), guardadas no MySQL por idioma (tabela tmdb_lists) e renovadas do TMDB depois de
 * TMDB_LISTS_TTL_SECONDS. Se o TMDB falhar, vale a última lista gravada (ou lista vazia).
 * O Redis não guarda dados de filmes.
 */
import { and, eq } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { tmdbLists } from '../db/schema.ts'
import { getEnv } from '../lib/env.ts'
import type { Locale } from '../lib/locale.ts'
import { fetchHomeList } from './tmdb.service.ts'
import type { TmdbHomeList } from './tmdb.service.ts'

export interface HomeListItem {
  id: number
  title: string
  originalTitle: string | null
  overview: string | null
  releaseDate: string | null
  posterPath: string | null
  voteAverage: number | null
  genreIds: number[]
}

const trimmed = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null)

function parseItems(json: string): HomeListItem[] | null {
  try {
    const value = JSON.parse(json) as HomeListItem[]
    return Array.isArray(value) ? value : null
  }
  catch {
    return null
  }
}

export async function getHomeList(list: TmdbHomeList, locale: Locale): Promise<HomeListItem[]> {
  const where = and(eq(tmdbLists.listKey, list), eq(tmdbLists.locale, locale))
  const [row] = await getDb().select().from(tmdbLists).where(where).limit(1)
  const stored = row ? parseItems(row.itemsJson) : null
  const fresh = row && Date.now() - row.fetchedAt.getTime() < getEnv().TMDB_LISTS_TTL_SECONDS * 1000
  if (stored && fresh) return stored

  const results = await fetchHomeList(list, locale)
  if (!results) return stored ?? []
  const items: HomeListItem[] = results.map(r => ({
    id: r.id,
    title: trimmed(r.title) ?? trimmed(r.original_title) ?? `TMDB ${r.id}`,
    originalTitle: trimmed(r.original_title),
    overview: trimmed(r.overview),
    releaseDate: r.release_date && /^\d{4}-\d{2}-\d{2}$/.test(r.release_date) ? r.release_date : null,
    posterPath: r.poster_path ?? null,
    voteAverage: typeof r.vote_average === 'number' ? r.vote_average : null,
    genreIds: Array.isArray(r.genre_ids) ? r.genre_ids.filter(id => Number.isInteger(id)) : [],
  }))
  const now = new Date()
  await getDb()
    .insert(tmdbLists)
    .values({ listKey: list, locale, itemsJson: JSON.stringify(items), fetchedAt: now })
    .onDuplicateKeyUpdate({ set: { itemsJson: JSON.stringify(items), fetchedAt: now } })
  return items
}
