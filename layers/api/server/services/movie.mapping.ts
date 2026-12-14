/**
 * Mapeamento puro da resposta do TMDB para as linhas de `movies`, `movie_genres` e
 * `movie_translations` (seções 8.3 e 8.4). Sem banco, sem rede: testável isoladamente.
 */
import type { movieGenres, movies, movieTranslations } from '../db/schema.ts'
import { SUPPORTED_LOCALES, splitLocale } from '../lib/locale.ts'
import type { Locale } from '../lib/locale.ts'
import type { TmdbCredits, TmdbImage, TmdbMovie, TmdbTranslation, TmdbWatchProviders } from './tmdb.service.ts'

export type MovieInsert = typeof movies.$inferInsert & { tmdbPayload: string }
export type MovieGenreInsert = typeof movieGenres.$inferInsert
export type MovieTranslationInsert = typeof movieTranslations.$inferInsert & { locale: Locale }

const MAIN_LOCALE = 'en-US'
const ORIGINAL = 'original'

const nonEmpty = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null)

function baseTranslation(movie: TmdbMovie, locale: Locale): { t: TmdbTranslation, code: string } | null {
  const { language, region } = splitLocale(locale)
  const list = movie.translations?.translations ?? []
  const exact = list.find(t => t.iso_639_1 === language && t.iso_3166_1 === region)
  const sameLanguage = exact ?? list.find(t => t.iso_639_1 === language)
  if (!sameLanguage) return null
  return { t: sameLanguage, code: `${sameLanguage.iso_639_1}-${sameLanguage.iso_3166_1}` }
}

function bestPoster(posters: TmdbImage[], language: string): string | null {
  const candidates = posters
    .filter(p => p.iso_639_1 === language && p.file_path)
    .sort((a, b) => (b.vote_average - a.vote_average) || (b.vote_count - a.vote_count))
  return candidates[0]?.file_path ?? null
}

/** Uma linha de `movie_translations` para o idioma `locale`, aplicando a cadeia de fallback. */
export function buildTranslation(movie: TmdbMovie, locale: Locale, fetchedAt: Date): MovieTranslationInsert {
  const { language } = splitLocale(locale)
  const originalTitle = nonEmpty(movie.original_title) ?? nonEmpty(movie.title) ?? `TMDB ${movie.id}`
  const mainTitle = nonEmpty(movie.title)
  const mainOverview = nonEmpty(movie.overview)

  // Para en-US, a resposta principal (language=en-US) é a própria tradução base.
  let base = baseTranslation(movie, locale)
  if (!base && locale === MAIN_LOCALE) {
    base = { t: { iso_639_1: 'en', iso_3166_1: 'US', data: { title: movie.title, overview: movie.overview, tagline: movie.tagline } }, code: MAIN_LOCALE }
  }

  // Título: base → original (se o idioma original for o de L) → principal (en-US) → original.
  let title: string
  let titleSource: string
  let titleIsOtherLanguage = false
  const baseTitle = nonEmpty(base?.t.data?.title)
  if (baseTitle) {
    title = baseTitle
    titleSource = base!.code
  }
  else if (movie.original_language === language) {
    title = originalTitle
    titleSource = ORIGINAL
  }
  else if (mainTitle) {
    title = mainTitle
    titleSource = MAIN_LOCALE
    titleIsOtherLanguage = language !== 'en'
  }
  else {
    title = originalTitle
    titleSource = ORIGINAL
    titleIsOtherLanguage = true
  }

  // Sinopse: base → principal (en-US) → NULL.
  let overview = nonEmpty(base?.t.data?.overview)
  let overviewIsOtherLanguage = false
  if (!overview && mainOverview) {
    overview = mainOverview
    overviewIsOtherLanguage = language !== 'en'
  }

  return {
    tmdbId: movie.id,
    locale,
    title: title.slice(0, 500),
    overview,
    // Tagline sem fallback (texto de marketing).
    tagline: nonEmpty(base?.t.data?.tagline)?.slice(0, 500) ?? null,
    posterPath: bestPoster(movie.images?.posters ?? [], language) ?? movie.poster_path ?? null,
    sourceLocale: titleSource,
    isFallback: titleIsOtherLanguage || overviewIsOtherLanguage,
    fetchedAt,
    createdAt: fetchedAt,
    updatedAt: fetchedAt,
  }
}

/** Tamanho máximo do elenco guardado (na ordem de créditos do TMDB). */
export const CAST_MAX = 30

export interface CreditsView {
  directors: Array<{ id: number, name: string }>
  cast: Array<{ id: number, name: string, character: string | null, profilePath: string | null }>
}

/** Créditos compactos: diretores e o elenco de atuação (como a página antiga: `Acting`). */
export function buildCredits(credits: TmdbCredits | null | undefined): CreditsView {
  const directors = (credits?.crew ?? [])
    .filter(c => c.job === 'Director' && nonEmpty(c.name))
    .map(c => ({ id: c.id, name: nonEmpty(c.name)! }))
    .filter((c, i, all) => all.findIndex(o => o.id === c.id) === i)
  const cast = (credits?.cast ?? [])
    .filter(c => nonEmpty(c.name) && (!c.known_for_department || c.known_for_department === 'Acting'))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, CAST_MAX)
    .map(c => ({
      id: c.id,
      name: nonEmpty(c.name)!,
      character: nonEmpty(c.character),
      profilePath: nonEmpty(c.profile_path ?? null),
    }))
  return { directors, cast }
}

/** Onde assistir no Brasil, por assinatura (`flatrate`, como a página antiga). */
export interface ProvidersBrView {
  /** Página do TMDB/JustWatch com os links para cada serviço. */
  link: string | null
  flatrate: Array<{ id: number, name: string, logoPath: string | null, priority: number }>
}

export function buildProvidersBr(providers: TmdbWatchProviders | null | undefined): ProvidersBrView {
  const br = providers?.results?.BR
  const flatrate = (br?.flatrate ?? [])
    .filter(p => typeof p.provider_id === 'number' && nonEmpty(p.provider_name))
    .map(p => ({
      id: p.provider_id,
      name: nonEmpty(p.provider_name)!,
      logoPath: nonEmpty(p.logo_path ?? null),
      priority: typeof p.display_priority === 'number' ? p.display_priority : 999,
    }))
    .sort((a, b) => a.priority - b.priority)
    .filter((p, i, all) => all.findIndex(o => o.id === p.id) === i)
  return { link: nonEmpty(br?.link ?? null), flatrate }
}

export function buildMovieRows(movie: TmdbMovie, fetchedAt: Date): {
  movie: MovieInsert
  genres: MovieGenreInsert[]
  translations: MovieTranslationInsert[]
} {
  const { translations: _t, images: _i, credits, 'watch/providers': providers, ...payload } = movie
  const releaseDate = nonEmpty(movie.release_date)
  return {
    movie: {
      tmdbId: movie.id,
      originalTitle: (nonEmpty(movie.original_title) ?? nonEmpty(movie.title) ?? `TMDB ${movie.id}`).slice(0, 500),
      originalLanguage: nonEmpty(movie.original_language),
      releaseDate: releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate : null,
      runtime: typeof movie.runtime === 'number' && movie.runtime > 0 ? movie.runtime : null,
      voteAverage: typeof movie.vote_average === 'number' ? movie.vote_average : null,
      voteCount: typeof movie.vote_count === 'number' ? movie.vote_count : null,
      originCountryJson: JSON.stringify(Array.isArray(movie.origin_country) ? movie.origin_country : []),
      defaultPosterPath: movie.poster_path ?? null,
      backdropPath: movie.backdrop_path ?? null,
      tmdbPayload: JSON.stringify(payload),
      // Sem `credits` na resposta (não deveria acontecer): fica NULL e é buscado depois.
      creditsJson: credits ? JSON.stringify(buildCredits(credits)) : null,
      providersBrJson: providers ? JSON.stringify(buildProvidersBr(providers)) : null,
      providersBrFetchedAt: providers ? fetchedAt : null,
      fetchedAt,
      createdAt: fetchedAt,
      updatedAt: fetchedAt,
    },
    genres: (movie.genres ?? []).map((g, position) => ({ movieId: movie.id, genreId: g.id, position })),
    translations: SUPPORTED_LOCALES.map(locale => buildTranslation(movie, locale, fetchedAt)),
  }
}
