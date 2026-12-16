/**
 * Regra de negócio central (seções 0.9 e 8.6): dados de filmes no MySQL, por idioma.
 * MySQL primeiro; se faltar, UMA chamada ao TMDB grava os três idiomas. O Redis só guarda o
 * lock contra buscas duplicadas, o cache negativo e o rate limit — nunca dados de filmes.
 */
import { and, eq, inArray, sql } from 'drizzle-orm'
import { getDb, withTransaction } from '../db/client.ts'
import { genreTranslations, movieGenres, movies, movieTranslations } from '../db/schema.ts'
import type { MovieRow, MovieTranslationRow } from '../db/schema.ts'
import { AppError, MESSAGES, notFound, tmdbUnavailable } from '../graphql/errors.ts'
import { getEnv } from '../lib/env.ts'
import { SUPPORTED_LOCALES } from '../lib/locale.ts'
import type { Locale } from '../lib/locale.ts'
import { enforceRateLimit } from '../lib/ratelimit.ts'
import { getRedis, rkey } from '../lib/redis.ts'
import { buildCredits, buildMovieRows, buildProvidersBr } from './movie.mapping.ts'
import type { CreditsView, ProvidersBrView } from './movie.mapping.ts'
import { fetchCredits, fetchGenres, fetchMovie, fetchWatchProviders } from './tmdb.service.ts'

/** Filme num idioma, montado a partir de `movies` + `movie_translations`. */
export interface MovieView {
  tmdbId: number
  locale: Locale
  title: string
  originalTitle: string
  overview: string | null
  tagline: string | null
  releaseDate: string | null
  runtime: number | null
  voteAverage: number | null
  voteCount: number | null
  originalLanguage: string | null
  originCountry: string[]
  posterPath: string | null
  backdropPath: string | null
  isFallback: boolean
  createdAt: Date
  updatedAt: Date
}

export interface GenreView {
  id: number
  name: string
}

export const LOCK_TTL_SECONDS = 10
const LOCK_WAIT_MS = 200
const LOCK_MAX_WAITS = 5
/** Máximo de buscas simultâneas ao TMDB numa leitura em lote (seção 8.7). */
export const TMDB_MAX_CONCURRENCY = 5

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function parseCountries(json: string): string[] {
  try {
    const value = JSON.parse(json)
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  }
  catch {
    return []
  }
}

/** Linha de `movies` sem as colunas grandes (payload, créditos, streamings), que a leitura não traz. */
export type MovieListRow = Omit<MovieRow, 'tmdbPayload' | 'creditsJson' | 'providersBrJson' | 'providersBrFetchedAt'>

export function toMovieView(m: MovieListRow, t: MovieTranslationRow): MovieView {
  return {
    tmdbId: m.tmdbId,
    locale: t.locale as Locale,
    title: t.title,
    originalTitle: m.originalTitle,
    overview: t.overview,
    tagline: t.tagline,
    releaseDate: m.releaseDate,
    runtime: m.runtime,
    voteAverage: m.voteAverage === null ? null : Number(m.voteAverage),
    voteCount: m.voteCount,
    originalLanguage: m.originalLanguage,
    originCountry: parseCountries(m.originCountryJson),
    posterPath: t.posterPath ?? m.defaultPosterPath,
    backdropPath: m.backdropPath,
    isFallback: Boolean(t.isFallback),
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  }
}

/** Colunas da leitura de filmes (sem o `tmdb_payload`, que é grande e não é exposto). */
export const movieColumns = {
  tmdbId: movies.tmdbId,
  originalTitle: movies.originalTitle,
  originalLanguage: movies.originalLanguage,
  releaseDate: movies.releaseDate,
  runtime: movies.runtime,
  voteAverage: movies.voteAverage,
  voteCount: movies.voteCount,
  originCountryJson: movies.originCountryJson,
  defaultPosterPath: movies.defaultPosterPath,
  backdropPath: movies.backdropPath,
  fetchedAt: movies.fetchedAt,
  createdAt: movies.createdAt,
  updatedAt: movies.updatedAt,
}

export const translationColumns = {
  tmdbId: movieTranslations.tmdbId,
  locale: movieTranslations.locale,
  title: movieTranslations.title,
  overview: movieTranslations.overview,
  tagline: movieTranslations.tagline,
  posterPath: movieTranslations.posterPath,
  sourceLocale: movieTranslations.sourceLocale,
  isFallback: movieTranslations.isFallback,
  fetchedAt: movieTranslations.fetchedAt,
  createdAt: movieTranslations.createdAt,
  updatedAt: movieTranslations.updatedAt,
}

/** UMA consulta (JOIN) para vários filmes num idioma. */
export async function readMovieViews(ids: readonly number[], locale: Locale): Promise<Map<number, MovieView>> {
  const result = new Map<number, MovieView>()
  if (ids.length === 0) return result
  const found = await getDb()
    .select({ m: movieColumns, t: translationColumns })
    .from(movies)
    .innerJoin(movieTranslations, and(eq(movieTranslations.tmdbId, movies.tmdbId), eq(movieTranslations.locale, locale)))
    .where(inArray(movies.tmdbId, [...new Set(ids)]))
  for (const row of found) {
    result.set(row.m.tmdbId, toMovieView(row.m, row.t))
  }
  return result
}

async function movieExists(tmdbId: number): Promise<boolean> {
  const [row] = await getDb().select({ id: movies.tmdbId }).from(movies).where(eq(movies.tmdbId, tmdbId)).limit(1)
  return Boolean(row)
}

const missingKey = (id: number) => rkey('tmdb', 'missing', id)
const lockKey = (id: number) => rkey('lock', 'tmdb', id)

/**
 * Fluxo `getMovie(tmdbId, locale)` (seção 8.6). `ip` identifica o cliente no rate limit das
 * buscas ao TMDB (só conta quando há chamada ao TMDB).
 */
export async function getMovie(tmdbId: number, locale: Locale, opts: { ip: string }): Promise<MovieView> {
  const redis = getRedis()
  for (let wait = 0; ; wait++) {
    // 1 e 2: MySQL primeiro.
    const found = (await readMovieViews([tmdbId], locale)).get(tmdbId)
    if (found) return found

    // 3 e 4: filme existe sem a tradução (idioma novo) ou não existe (cache negativo).
    const exists = await movieExists(tmdbId)
    if (!exists && await redis.exists(missingKey(tmdbId))) throw notFound(MESSAGES.movieNotFound)

    // 6: lock por filme (qualquer idioma). Sem o lock, espera e volta ao passo 1.
    const token = crypto.randomUUID()
    const acquired = (await redis.set(lockKey(tmdbId), token, { nx: true, ex: LOCK_TTL_SECONDS })) === 'OK'
    if (!acquired && wait < LOCK_MAX_WAITS) {
      await sleep(LOCK_WAIT_MS)
      continue
    }

    try {
      // 5: rate limit de buscas no TMDB por IP (só quando o TMDB será chamado).
      await enforceRateLimit('tmdbFetchIp', opts.ip)
      return await fetchAndStore(tmdbId, locale, exists)
    }
    finally {
      // 8: libera o lock (só se ainda for nosso).
      if (acquired && (await redis.get<string>(lockKey(tmdbId))) === token) await redis.del(lockKey(tmdbId))
    }
  }
}

async function fetchAndStore(tmdbId: number, locale: Locale, existed: boolean): Promise<MovieView> {
  const result = await fetchMovie(tmdbId)
  if (result.kind === 'not_found') {
    await getRedis().set(missingKey(tmdbId), 1, { ex: getEnv().TMDB_NEGATIVE_CACHE_TTL_SECONDS })
    throw notFound(MESSAGES.movieNotFound)
  }
  if (result.kind === 'unavailable') throw tmdbUnavailable() // nada é gravado

  const rows = buildMovieRows(result.movie, new Date())
  await withTransaction(async (tx) => {
    if (!existed) {
      // INSERT IGNORE: se outra requisição gravou antes, mantém as linhas existentes.
      await tx.insert(movies).ignore().values(rows.movie)
      if (rows.genres.length) await tx.insert(movieGenres).ignore().values(rows.genres)
    }
    // Com o filme existente, só as traduções faltantes entram; dados neutros não mudam.
    await tx.insert(movieTranslations).ignore().values(rows.translations)
  })
  await ensureGenreNames(rows.genres.map(g => g.genreId))

  const view = (await readMovieViews([tmdbId], locale)).get(tmdbId)
  if (!view) throw new Error(`Filme ${tmdbId} não encontrado após gravação`)
  return view
}

/** Upsert em lote dos nomes de gêneros (uma única instrução). */
async function upsertGenreNames(entries: Array<{ genreId: number, locale: Locale, name: string }>): Promise<void> {
  if (entries.length === 0) return
  const now = new Date()
  await getDb()
    .insert(genreTranslations)
    .values(entries.map(e => ({ ...e, name: e.name.slice(0, 100), createdAt: now, updatedAt: now })))
    .onDuplicateKeyUpdate({ set: { name: sql`values(${genreTranslations.name})`, updatedAt: now } })
}

async function fetchGenreEntries(locales: readonly Locale[]) {
  const lists = await Promise.all(locales.map(async locale => ({ locale, genres: await fetchGenres(locale) })))
  return lists.flatMap(({ locale, genres }) => (genres ?? []).map(g => ({ genreId: g.id, locale, name: g.name })))
}

/** Busca os nomes dos gêneros nos três idiomas (3 chamadas no total) e grava. */
export async function syncGenres(): Promise<number> {
  const entries = await fetchGenreEntries(SUPPORTED_LOCALES)
  await upsertGenreNames(entries)
  return entries.length
}

/** Garante nome em todos os idiomas para os gêneros informados (gênero novo no TMDB). */
export async function ensureGenreNames(genreIds: readonly number[]): Promise<void> {
  const ids = [...new Set(genreIds)]
  if (ids.length === 0) return
  const existing = await getDb()
    .select({ genreId: genreTranslations.genreId, locale: genreTranslations.locale })
    .from(genreTranslations)
    .where(inArray(genreTranslations.genreId, ids))
  const have = new Set(existing.map(e => `${e.genreId}|${e.locale}`))
  const missingLocales = SUPPORTED_LOCALES.filter(l => ids.some(id => !have.has(`${id}|${l}`)))
  if (missingLocales.length === 0) return
  await upsertGenreNames(await fetchGenreEntries(missingLocales))
}

/** Gêneros de vários filmes no idioma pedido, na ordem do TMDB: UMA consulta. */
export async function genresForMovies(keys: ReadonlyArray<{ tmdbId: number, locale: Locale }>): Promise<Map<string, GenreView[]>> {
  const result = new Map<string, GenreView[]>(keys.map(k => [`${k.tmdbId}|${k.locale}`, []]))
  if (keys.length === 0) return result
  const ids = [...new Set(keys.map(k => k.tmdbId))]
  const found = await getDb()
    .select({
      movieId: movieGenres.movieId,
      genreId: movieGenres.genreId,
      position: movieGenres.position,
      locale: genreTranslations.locale,
      name: genreTranslations.name,
    })
    .from(movieGenres)
    .leftJoin(genreTranslations, eq(genreTranslations.genreId, movieGenres.genreId))
    .where(inArray(movieGenres.movieId, ids))
    .orderBy(movieGenres.movieId, movieGenres.position)

  // Agrupa por filme → gênero → nomes por idioma.
  const byMovie = new Map<number, Map<number, Map<string, string>>>()
  for (const r of found) {
    const genres = byMovie.get(r.movieId) ?? new Map<number, Map<string, string>>()
    byMovie.set(r.movieId, genres)
    const names = genres.get(r.genreId) ?? new Map<string, string>()
    genres.set(r.genreId, names)
    if (r.locale && r.name) names.set(r.locale, r.name)
  }
  for (const k of keys) {
    const genres = byMovie.get(k.tmdbId)
    if (!genres) continue
    result.set(`${k.tmdbId}|${k.locale}`, [...genres].map(([id, names]) => ({
      id,
      name: names.get(k.locale) ?? names.get('en-US') ?? names.values().next().value ?? `#${id}`,
    })))
  }
  return result
}

/**
 * Leitura em lote para o DataLoader: uma consulta por idioma; os ausentes (raro) passam pelo
 * fluxo completo com no máximo 5 buscas simultâneas ao TMDB.
 */
export async function loadMovies(
  keys: ReadonlyArray<{ tmdbId: number, locale: Locale }>,
  opts: { ip: string },
): Promise<Array<MovieView | Error>> {
  const byLocale = new Map<Locale, number[]>()
  for (const k of keys) byLocale.set(k.locale, [...(byLocale.get(k.locale) ?? []), k.tmdbId])
  const views = new Map<string, MovieView>()
  for (const [locale, ids] of byLocale) {
    for (const [id, view] of await readMovieViews(ids, locale)) views.set(`${id}|${locale}`, view)
  }

  const missing = keys.filter(k => !views.has(`${k.tmdbId}|${k.locale}`))
  const errors = new Map<string, Error>()
  let next = 0
  const worker = async () => {
    while (next < missing.length) {
      const k = missing[next++]!
      const key = `${k.tmdbId}|${k.locale}`
      try {
        views.set(key, await getMovie(k.tmdbId, k.locale, opts))
      }
      catch (error) {
        errors.set(key, error instanceof Error ? error : new AppError('INTERNAL_SERVER_ERROR', String(error)))
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(TMDB_MAX_CONCURRENCY, missing.length) }, worker))

  return keys.map((k) => {
    const key = `${k.tmdbId}|${k.locale}`
    return views.get(key) ?? errors.get(key) ?? new Error(`Filme ${k.tmdbId} indisponível`)
  })
}

/**
 * Para gravações que dependem de um filme (seção 8.8): garante o filme no MySQL.
 * NOT_FOUND vira BAD_USER_INPUT; TMDB_UNAVAILABLE continua 503.
 */
export async function requireMovie(tmdbId: number, locale: Locale, opts: { ip: string }): Promise<MovieView> {
  try {
    return await getMovie(tmdbId, locale, opts)
  }
  catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') throw new AppError('BAD_USER_INPUT', MESSAGES.movieNotFound)
    throw error
  }
}

function parseCredits(json: string): CreditsView | null {
  try {
    const value = JSON.parse(json) as CreditsView
    return Array.isArray(value?.cast) && Array.isArray(value?.directors) ? value : null
  }
  catch {
    return null
  }
}

/**
 * Elenco e direção do filme (já gravado no MySQL). Filmes gravados antes de a busca trazer os
 * créditos têm `credits_json` NULL: uma chamada a `/movie/{id}/credits` preenche e grava.
 * Se o TMDB falhar, retorna null (a página segue sem o elenco) e tenta de novo na próxima vez.
 */
export async function getMovieCredits(tmdbId: number, opts: { ip: string }): Promise<CreditsView | null> {
  const [row] = await getDb().select({ creditsJson: movies.creditsJson }).from(movies).where(eq(movies.tmdbId, tmdbId)).limit(1)
  if (!row) return null
  if (row.creditsJson !== null) return parseCredits(row.creditsJson)
  return fetchAndStoreCredits(tmdbId, opts)
}

/** `/movie/{id}/credits` no TMDB (conta no rate limit tmdbFetchIp) e grava em `credits_json`. */
async function fetchAndStoreCredits(tmdbId: number, opts: { ip: string }): Promise<CreditsView | null> {
  await enforceRateLimit('tmdbFetchIp', opts.ip)
  const credits = await fetchCredits(tmdbId)
  if (!credits) return null
  const view = buildCredits(credits)
  await getDb().update(movies).set({ creditsJson: JSON.stringify(view) }).where(eq(movies.tmdbId, tmdbId))
  return view
}

const CREDITS_FETCH_CONCURRENCY = 3

/**
 * Créditos de vários filmes (DataLoader): UMA consulta ao MySQL para a lista inteira. Só os
 * filmes com `credits_json` NULL vão ao TMDB (no máximo 3 ao mesmo tempo) e são gravados.
 * Por filme, como no resolver: rate limit estourado → null; outro erro → o Error daquele filme.
 */
export async function getMoviesCredits(ids: readonly number[], opts: { ip: string }): Promise<Map<number, CreditsView | null | Error>> {
  const result = new Map<number, CreditsView | null | Error>()
  const unique = [...new Set(ids)]
  if (unique.length === 0) return result
  const rows = await getDb()
    .select({ id: movies.tmdbId, creditsJson: movies.creditsJson })
    .from(movies)
    .where(inArray(movies.tmdbId, unique))
  const missing: number[] = []
  for (const row of rows) {
    if (row.creditsJson === null) missing.push(row.id)
    else result.set(row.id, parseCredits(row.creditsJson))
  }
  let next = 0
  const worker = async () => {
    while (next < missing.length) {
      const id = missing[next++]!
      try {
        result.set(id, await fetchAndStoreCredits(id, opts))
      }
      catch (error) {
        result.set(id, error instanceof AppError && error.code === 'RATE_LIMITED' ? null : error as Error)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CREDITS_FETCH_CONCURRENCY, missing.length) }, worker))
  return result
}

function parseProvidersBr(json: string): ProvidersBrView | null {
  try {
    const value = JSON.parse(json) as ProvidersBrView
    return Array.isArray(value?.flatrate) ? value : null
  }
  catch {
    return null
  }
}

const PROVIDERS_REFRESH_CONCURRENCY = 3

/** Busca de novo no TMDB e grava; se falhar (ou estourar o rate limit), devolve `stored`. */
async function refreshProvidersBr(tmdbId: number, stored: ProvidersBrView | null, opts: { ip: string }): Promise<ProvidersBrView | null> {
  try {
    await enforceRateLimit('tmdbFetchIp', opts.ip)
  }
  catch (error) {
    if (error instanceof AppError && error.code === 'RATE_LIMITED') return stored
    throw error
  }
  const fresh = await fetchWatchProviders(tmdbId)
  if (!fresh) return stored
  const view = buildProvidersBr(fresh)
  await getDb()
    .update(movies)
    .set({ providersBrJson: JSON.stringify(view), providersBrFetchedAt: new Date() })
    .where(eq(movies.tmdbId, tmdbId))
  return view
}

/**
 * Onde assistir no Brasil para vários filmes (DataLoader): UMA consulta ao MySQL; só os que
 * nunca foram buscados ou passaram de TMDB_PROVIDERS_TTL_SECONDS vão ao TMDB
 * (`/movie/{id}/watch/providers`, no máximo 3 ao mesmo tempo) e são gravados. Se o TMDB
 * falhar, vale o que já estava gravado (ou null).
 */
export async function getMoviesProvidersBr(ids: readonly number[], opts: { ip: string }): Promise<Map<number, ProvidersBrView | null>> {
  const result = new Map<number, ProvidersBrView | null>()
  const unique = [...new Set(ids)]
  if (unique.length === 0) return result
  const rows = await getDb()
    .select({ id: movies.tmdbId, json: movies.providersBrJson, fetchedAt: movies.providersBrFetchedAt })
    .from(movies)
    .where(inArray(movies.tmdbId, unique))
  const ttlMs = getEnv().TMDB_PROVIDERS_TTL_SECONDS * 1000
  const stale: Array<{ id: number, stored: ProvidersBrView | null }> = []
  for (const row of rows) {
    const stored = row.json === null ? null : parseProvidersBr(row.json)
    const ageMs = row.fetchedAt ? Date.now() - row.fetchedAt.getTime() : Number.POSITIVE_INFINITY
    result.set(row.id, stored)
    if (!stored || ageMs >= ttlMs) stale.push({ id: row.id, stored })
  }
  let next = 0
  const worker = async () => {
    while (next < stale.length) {
      const item = stale[next++]!
      result.set(item.id, await refreshProvidersBr(item.id, item.stored, opts))
    }
  }
  await Promise.all(Array.from({ length: Math.min(PROVIDERS_REFRESH_CONCURRENCY, stale.length) }, worker))
  return result
}

/** Onde assistir no Brasil para um filme (ver getMoviesProvidersBr). */
export async function getMovieProvidersBr(tmdbId: number, opts: { ip: string }): Promise<ProvidersBrView | null> {
  return (await getMoviesProvidersBr([tmdbId], opts)).get(tmdbId) ?? null
}

/**
 * Todos os gêneros de filme no idioma pedido, por nome (MySQL). Se a tabela ainda estiver vazia
 * nesse idioma (instalação nova), sincroniza uma vez com o TMDB.
 */
export async function listGenres(locale: Locale): Promise<GenreView[]> {
  const read = () => getDb()
    .select({ id: genreTranslations.genreId, name: genreTranslations.name })
    .from(genreTranslations)
    .where(eq(genreTranslations.locale, locale))
  let rows = await read()
  if (rows.length === 0) {
    await syncGenres()
    rows = await read()
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name, locale))
}
