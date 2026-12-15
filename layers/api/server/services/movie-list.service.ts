/**
 * Listagem genérica de filmes (página /filmes): critérios combináveis (pessoa do elenco, pessoa
 * da equipe, gênero, ano, streaming no Brasil, país de origem, ordem) viram parâmetros de
 * `/discover/movie`; ou uma lista pronta do TMDB (em alta, melhores, lançamentos), que não
 * se combina com os demais critérios. Nada é gravado.
 */
import { badInput } from '../graphql/errors.ts'
import type { Locale } from '../lib/locale.ts'
import { fetchMovieListPage } from './tmdb.service.ts'
import type { TmdbSearchPage } from './tmdb.service.ts'

export type MovieListKind = 'popular' | 'top_rated' | 'now_playing'
export type MovieListSort = 'popularity' | 'rating' | 'newest'

export interface MovieListFilter {
  list?: MovieListKind
  castId?: number
  crewId?: number
  genreId?: number
  year?: number
  providerId?: number
  /** ISO 3166-1, ex.: BR. */
  country?: string
  sort?: MovieListSort
}

/** Ordem "melhores notas": exige um mínimo de votos para não subir filme com 3 votos. */
export const RATING_MIN_VOTES = 200

const isoDate = (d: Date) => d.toISOString().slice(0, 10)

/** Critérios → parâmetros de `/discover/movie` (sem idioma e página). */
export function discoverParams(filter: MovieListFilter, today = new Date()): Record<string, string> {
  const p: Record<string, string> = {}
  if (filter.castId) p.with_cast = String(filter.castId)
  if (filter.crewId) p.with_crew = String(filter.crewId)
  if (filter.genreId) p.with_genres = String(filter.genreId)
  if (filter.year) p.primary_release_year = String(filter.year)
  if (filter.country) p.with_origin_country = filter.country
  if (filter.providerId) {
    p.with_watch_providers = String(filter.providerId)
    p.watch_region = 'BR'
    p.with_watch_monetization_types = 'flatrate'
  }
  switch (filter.sort ?? 'popularity') {
    case 'rating':
      p.sort_by = 'vote_average.desc'
      p['vote_count.gte'] = String(RATING_MIN_VOTES)
      break
    case 'newest':
      p.sort_by = 'primary_release_date.desc'
      p['primary_release_date.lte'] = isoDate(today)
      break
    default:
      p.sort_by = 'popularity.desc'
  }
  return p
}

/** Uma página da listagem. Lista pronta + outro critério → BAD_USER_INPUT. TMDB fora → null. */
export async function getMovieListPage(filter: MovieListFilter, locale: Locale, page: number): Promise<TmdbSearchPage | null> {
  if (filter.list) {
    const others = Object.entries(filter).filter(([k, v]) => k !== 'list' && v !== undefined)
    if (others.length) throw badInput('Uma lista pronta não se combina com outros critérios.')
    return fetchMovieListPage({ list: filter.list }, locale, page)
  }
  return fetchMovieListPage({ discover: discoverParams(filter) }, locale, page)
}
