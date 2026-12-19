/** Formatação de dados de filme para exibição (funções puras, auto-importadas pelo Nuxt). */

/** Partes de uma data AAAA-MM-DD sem passar por fuso horário. */
function parseIsoDate(value: string | null | undefined): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
}

export function releaseYear(value: string | null | undefined): string | null {
  return parseIsoDate(value)?.getUTCFullYear().toString() ?? null
}

/** Dia e mês abreviado (ex.: { day: '23', month: 'MAI' }) no idioma informado. */
export function releaseDayMonth(value: string | null | undefined, locale: string): { day: string, month: string } | null {
  const date = parseIsoDate(value)
  if (!date) return null
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
    .format(date)
    .replace('.', '')
    .toUpperCase()
  return { day: String(date.getUTCDate()).padStart(2, '0'), month }
}

/** Nota do TMDB (0–10) com uma casa decimal, ou null quando não há votos. */
export function formatVote(value: number | null | undefined, locale: string): string | null {
  if (value == null || value <= 0) return null
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)
}

export function genreNames(genres: { name: string }[], max = 3): string {
  return genres.slice(0, max).map(g => g.name).join(', ')
}

/** Iniciais para avatar (ex.: "Ana Beatriz Souza" → "AS"). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toUpperCase()
}

/**
 * Data de um instante ISO (ex.: "2026-12-13T10:00:00.000Z") no formato curto do idioma (13/12/2026).
 * `timeZone` omitido = fuso do navegador; no SSR use 'UTC' para o HTML não depender do servidor.
 */
export function formatShortDate(iso: string, locale: string, timeZone?: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', year: 'numeric', timeZone }).format(date)
}

/** Data AAAA-MM-DD (ex.: estreia) no formato curto do idioma (15/12/2026), sem passar por fuso. */
export function formatIsoDate(value: string | null | undefined, locale: string): string | null {
  const date = parseIsoDate(value)
  if (!date) return null
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(date)
}

/** Faixa de cor da nota média (0–10). */
export type ScoreTier = 'excellent' | 'good' | 'average' | 'poor'

/**
 * Regra de negócio da nota média: ≥ 9 verde (excellent), ≥ 7 azul (good), ≥ 5 amarelo
 * (average), < 5 vermelho (poor). Usa a nota arredondada a uma casa, como ela é exibida.
 */
export function scoreTier(value: number): ScoreTier {
  const shown = Math.round(value * 10) / 10
  if (shown >= 9) return 'excellent'
  if (shown >= 7) return 'good'
  if (shown >= 5) return 'average'
  return 'poor'
}

/** Combina um lead SEO com a sinopse e trunca em limite de palavra até `max` caracteres. */
export function formatMetaDescription(lead: string, overview?: string | null, max = 155): string {
  const cleanLead = lead.replace(/\s+/g, ' ').trim()
  const cleanOverview = overview?.replace(/\s+/g, ' ').trim() ?? ''
  const full = cleanOverview ? `${cleanLead} ${cleanOverview}` : cleanLead
  if (full.length <= max) return full
  const cut = full.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const trimmed = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-.]+$/, '')
  return `${trimmed}…`
}
