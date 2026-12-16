/**
 * Cliente HTTP do TMDB (seção 8.2). Responsabilidade única: buscar e mapear. NÃO acessa o banco.
 * Nunca faz requisições a image.tmdb.org: só caminhos de imagem são lidos (como texto).
 */
import { getEnv } from '../lib/env.ts'
import { getLogger } from '../lib/log.ts'
import type { Locale } from '../lib/locale.ts'
import { createTtlCache } from '../lib/ttl-cache.ts'

export interface TmdbTranslation {
  iso_639_1: string
  iso_3166_1: string
  data?: { title?: string, overview?: string, tagline?: string }
}

export interface TmdbImage {
  file_path: string
  iso_639_1: string | null
  vote_average: number
  vote_count: number
}

export interface TmdbCastMember {
  id: number
  name?: string
  character?: string
  profile_path?: string | null
  known_for_department?: string
  order?: number
}

export interface TmdbCrewMember {
  id: number
  name?: string
  job?: string
}

export interface TmdbCredits {
  cast?: TmdbCastMember[]
  crew?: TmdbCrewMember[]
}

export interface TmdbProvider {
  provider_id: number
  provider_name?: string
  logo_path?: string | null
  display_priority?: number
}

/** Resposta de `/movie/{id}/watch/providers` (também em `append_to_response`). */
export interface TmdbWatchProviders {
  results?: Record<string, { link?: string, flatrate?: TmdbProvider[], rent?: TmdbProvider[], buy?: TmdbProvider[] }>
}

export interface TmdbMovie {
  id: number
  title?: string
  original_title?: string
  original_language?: string
  overview?: string
  tagline?: string
  release_date?: string
  runtime?: number | null
  vote_average?: number
  vote_count?: number
  origin_country?: string[]
  poster_path?: string | null
  backdrop_path?: string | null
  genres?: Array<{ id: number, name: string }>
  translations?: { translations?: TmdbTranslation[] }
  images?: { posters?: TmdbImage[] }
  credits?: TmdbCredits
  'watch/providers'?: TmdbWatchProviders
  [key: string]: unknown
}

export type FetchMovieResult =
  | { kind: 'found', movie: TmdbMovie }
  | { kind: 'not_found' }
  | { kind: 'unavailable' }

export const TMDB_TIMEOUT_MS = 5000

class RetryableError extends Error {}

async function tmdbGet(path: string, params: Record<string, string>): Promise<Response> {
  const env = getEnv()
  const url = new URL(`${env.TMDB_BASE_URL.replace(/\/$/, '')}${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

  const attempt = async () => {
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${env.VITE_API_ACCESS_TOKEN}`, accept: 'application/json' },
      signal: AbortSignal.timeout(TMDB_TIMEOUT_MS),
    })
    if (res.status >= 500) throw new RetryableError(`TMDB ${res.status}`)
    return res
  }

  try {
    return await attempt()
  }
  catch (error) {
    // Uma nova tentativa apenas em erro de rede ou 5xx (não em timeout).
    const isTimeout = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    if (isTimeout) throw error
    return attempt()
  }
}

/**
 * Uma única chamada traz o filme em en-US, as traduções, os pôsteres por idioma, os créditos e
 * onde assistir (por país).
 */
export async function fetchMovie(tmdbId: number): Promise<FetchMovieResult> {
  try {
    const res = await tmdbGet(`/movie/${tmdbId}`, {
      language: 'en-US',
      append_to_response: 'translations,images,credits,watch/providers',
      include_image_language: 'pt,en,es,null',
    })
    if (res.status === 404) return { kind: 'not_found' }
    if (!res.ok) {
      getLogger().warn('tmdb_unexpected_status', { status: res.status, tmdbId })
      return { kind: 'unavailable' } // 429, 401 (credencial) etc.
    }
    const movie = (await res.json()) as TmdbMovie
    if (typeof movie?.id !== 'number') return { kind: 'unavailable' }
    return { kind: 'found', movie }
  }
  catch (error) {
    getLogger().warn('tmdb_unavailable', { tmdbId, error })
    return { kind: 'unavailable' }
  }
}

/**
 * Só os créditos (elenco e equipe), para filmes gravados antes de a busca principal trazê-los.
 * Retorna null se o filme não existir ou o TMDB falhar.
 */
export async function fetchCredits(tmdbId: number): Promise<TmdbCredits | null> {
  try {
    const res = await tmdbGet(`/movie/${tmdbId}/credits`, { language: 'en-US' })
    if (!res.ok) {
      if (res.status !== 404) getLogger().warn('tmdb_credits_unexpected_status', { status: res.status, tmdbId })
      return null
    }
    const body = (await res.json()) as TmdbCredits
    return body && typeof body === 'object' ? body : null
  }
  catch (error) {
    getLogger().warn('tmdb_credits_unavailable', { tmdbId, error })
    return null
  }
}

/** Onde assistir (todos os países). Retorna null se o filme não existir ou o TMDB falhar. */
export async function fetchWatchProviders(tmdbId: number): Promise<TmdbWatchProviders | null> {
  try {
    const res = await tmdbGet(`/movie/${tmdbId}/watch/providers`, {})
    if (!res.ok) {
      if (res.status !== 404) getLogger().warn('tmdb_providers_unexpected_status', { status: res.status, tmdbId })
      return null
    }
    const body = (await res.json()) as TmdbWatchProviders
    return body && typeof body === 'object' ? body : null
  }
  catch (error) {
    getLogger().warn('tmdb_providers_unavailable', { tmdbId, error })
    return null
  }
}

export interface TmdbSearchResult {
  id: number
  title?: string
  original_title?: string
  overview?: string
  release_date?: string
  poster_path?: string | null
  vote_average?: number
  genre_ids?: number[]
}

export interface TmdbSearchPage {
  page: number
  totalPages: number
  results: TmdbSearchResult[]
}

/**
 * Busca de filmes por título no idioma pedido (como o frontend antigo, `/search/movie`).
 * O resultado não é gravado: o filme só entra no MySQL quando o usuário age sobre ele.
 * Retorna null se o TMDB falhar.
 */
export async function searchMovies(query: string, locale: Locale, page: number): Promise<TmdbSearchPage | null> {
  try {
    const res = await tmdbGet('/search/movie', { query, language: locale, include_adult: 'false', page: String(page) })
    if (!res.ok) {
      getLogger().warn('tmdb_search_unexpected_status', { status: res.status })
      return null
    }
    const body = (await res.json()) as { page?: number, total_pages?: number, results?: TmdbSearchResult[] }
    return {
      page: typeof body.page === 'number' ? body.page : page,
      totalPages: typeof body.total_pages === 'number' ? body.total_pages : 0,
      results: Array.isArray(body.results) ? body.results.filter(r => typeof r?.id === 'number') : [],
    }
  }
  catch (error) {
    getLogger().warn('tmdb_search_unavailable', { error })
    return null
  }
}

/**
 * Descoberta de filmes (Dica rápida): gênero + streaming por assinatura no Brasil, nota mínima
 * e votos mínimos, da maior nota para a menor (como o frontend antigo, `/discover/movie`).
 * Não grava nada. Retorna null se o TMDB falhar.
 */
export async function discoverMovies(
  input: { genreId: number, providerId: number, minVoteAverage: number, minVoteCount: number },
  locale: Locale,
  page: number,
): Promise<TmdbSearchPage | null> {
  try {
    const res = await tmdbGet('/discover/movie', {
      'language': locale,
      'with_genres': String(input.genreId),
      'watch_region': 'BR',
      'with_watch_providers': String(input.providerId),
      'with_watch_monetization_types': 'flatrate',
      'vote_average.gte': String(input.minVoteAverage),
      'vote_count.gte': String(input.minVoteCount),
      'sort_by': 'vote_average.desc',
      'include_adult': 'false',
      'page': String(page),
    })
    if (!res.ok) {
      getLogger().warn('tmdb_discover_unexpected_status', { status: res.status })
      return null
    }
    const body = (await res.json()) as { page?: number, total_pages?: number, results?: TmdbSearchResult[] }
    return {
      page: typeof body.page === 'number' ? body.page : page,
      totalPages: typeof body.total_pages === 'number' ? body.total_pages : 0,
      results: Array.isArray(body.results) ? body.results.filter(r => typeof r?.id === 'number') : [],
    }
  }
  catch (error) {
    getLogger().warn('tmdb_discover_unavailable', { error })
    return null
  }
}

/** Filtro de "filmes relacionados": uma pessoa no elenco, uma pessoa na equipe ou um gênero. */
export type TmdbRelatedFilter =
  | { withCast: number }
  | { withCrew: number }
  | { withGenre: number }

/**
 * Primeira página de `/discover/movie` com um filtro de relacionados, dos mais populares para os
 * menos populares, no idioma pedido. Não grava nada. Retorna null se o TMDB falhar.
 */
export async function discoverRelated(filter: TmdbRelatedFilter, locale: Locale): Promise<TmdbSearchResult[] | null> {
  const params: Record<string, string> = { language: locale, sort_by: 'popularity.desc', include_adult: 'false', page: '1' }
  if ('withCast' in filter) params.with_cast = String(filter.withCast)
  else if ('withCrew' in filter) params.with_crew = String(filter.withCrew)
  else params.with_genres = String(filter.withGenre)
  try {
    const res = await tmdbGet('/discover/movie', params)
    if (!res.ok) {
      getLogger().warn('tmdb_related_unexpected_status', { status: res.status })
      return null
    }
    const body = (await res.json()) as { results?: TmdbSearchResult[] }
    return Array.isArray(body.results) ? body.results.filter(r => typeof r?.id === 'number') : []
  }
  catch (error) {
    getLogger().warn('tmdb_related_unavailable', { error })
    return null
  }
}

function toSearchPage(body: { page?: number, total_pages?: number, results?: TmdbSearchResult[] }, page: number): TmdbSearchPage {
  return {
    page: typeof body.page === 'number' ? body.page : page,
    // O TMDB não entrega além da página 500.
    totalPages: Math.min(typeof body.total_pages === 'number' ? body.total_pages : 0, 500),
    results: Array.isArray(body.results) ? body.results.filter(r => typeof r?.id === 'number') : [],
  }
}

/**
 * Página de filmes da listagem genérica (/filmes): `/discover/movie` com os parâmetros já
 * montados (ver movie-list.service) ou uma lista pronta (`/movie/{list}`, região BR).
 * Não grava nada. Retorna null se o TMDB falhar.
 */
export async function fetchMovieListPage(
  source: { discover: Record<string, string> } | { list: 'popular' | 'top_rated' | 'now_playing' },
  locale: Locale,
  page: number,
): Promise<TmdbSearchPage | null> {
  const [path, params] = 'list' in source
    ? [`/movie/${source.list}`, { language: locale, region: 'BR', page: String(page) }]
    : ['/discover/movie', { ...source.discover, language: locale, include_adult: 'false', page: String(page) }]
  try {
    const res = await tmdbGet(path, params)
    if (!res.ok) {
      getLogger().warn('tmdb_movie_list_unexpected_status', { status: res.status, path })
      return null
    }
    return toSearchPage((await res.json()) as Parameters<typeof toSearchPage>[0], page)
  }
  catch (error) {
    getLogger().warn('tmdb_movie_list_unavailable', { path, error })
    return null
  }
}

/**
 * Nomes de pessoas já buscados (chave `id:idioma`), só em memória: o título da listagem
 * (/filmes?cast_id=...) não refaz /person no TMDB a cada página ou visita.
 */
const personNames = createTtlCache<string, string>({ max: 2000, ttlMs: 24 * 60 * 60 * 1000 })

export function resetPersonNameCache(): void {
  personNames.reset()
}

/** Nome de uma pessoa (ator, diretor...) no idioma pedido. null se não existir ou o TMDB falhar. */
export async function fetchPersonName(personId: number, locale: Locale): Promise<string | null> {
  const key = `${personId}:${locale}`
  const cached = personNames.get(key)
  if (cached !== undefined) return cached
  try {
    const res = await tmdbGet(`/person/${personId}`, { language: locale })
    if (!res.ok) {
      if (res.status !== 404) getLogger().warn('tmdb_person_unexpected_status', { status: res.status, personId })
      return null
    }
    const body = (await res.json()) as { name?: string }
    const name = typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : null
    // Só guarda nomes encontrados: uma falha passageira do TMDB não fica presa no cache.
    if (name) personNames.set(key, name)
    return name
  }
  catch (error) {
    getLogger().warn('tmdb_person_unavailable', { personId, error })
    return null
  }
}

export type TmdbHomeList = 'popular' | 'top_rated'

/**
 * Primeira página de uma lista pronta do TMDB (`/movie/popular` ou `/movie/top_rated`), no
 * Brasil e no idioma pedido, como a home do frontend antigo. Retorna null se o TMDB falhar.
 */
export async function fetchHomeList(list: TmdbHomeList, locale: Locale): Promise<TmdbSearchResult[] | null> {
  try {
    const res = await tmdbGet(`/movie/${list}`, { language: locale, page: '1', region: 'BR' })
    if (!res.ok) {
      getLogger().warn('tmdb_list_unexpected_status', { status: res.status, list })
      return null
    }
    const body = (await res.json()) as { results?: TmdbSearchResult[] }
    return Array.isArray(body.results) ? body.results.filter(r => typeof r?.id === 'number') : null
  }
  catch (error) {
    getLogger().warn('tmdb_list_unavailable', { list, error })
    return null
  }
}

/** Nomes dos gêneros de filme num idioma (seção 8.5). Retorna null se o TMDB falhar. */
export async function fetchGenres(locale: Locale): Promise<Array<{ id: number, name: string }> | null> {
  try {
    const res = await tmdbGet('/genre/movie/list', { language: locale })
    if (!res.ok) return null
    const body = (await res.json()) as { genres?: Array<{ id: number, name: string }> }
    return Array.isArray(body.genres) ? body.genres : null
  }
  catch (error) {
    getLogger().warn('tmdb_genres_unavailable', { locale, error })
    return null
  }
}
