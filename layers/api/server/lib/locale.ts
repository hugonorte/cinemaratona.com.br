/**
 * Idiomas suportados: fonte ÚNICA para o backend e para o @nuxtjs/i18n (seção 8.1).
 * Para adicionar um idioma, veja a seção 13, item 10, da documentação.
 */
export const SUPPORTED_LOCALES = ['pt-BR', 'en-US', 'es-ES'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'pt-BR'

/** Valores do enum GraphQL `Locale` (sem hífen). */
export type GraphqlLocale = 'PT_BR' | 'EN_US' | 'ES_ES'

export function isSupportedLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/** Idioma (ISO 639-1) e região (ISO 3166-1) de um código suportado. */
export function splitLocale(locale: Locale): { language: string, region: string } {
  const [language, region] = locale.split('-') as [string, string]
  return { language, region }
}

export function toGraphqlLocale(locale: Locale): GraphqlLocale {
  return locale.replace('-', '_').toUpperCase() as GraphqlLocale
}

export function fromGraphqlLocale(value: GraphqlLocale): Locale {
  const [lang, region] = value.split('_') as [string, string]
  const code = `${lang.toLowerCase()}-${region.toUpperCase()}`
  if (!isSupportedLocale(code)) throw new Error(`Locale inválido: ${value}`)
  return code
}

/** Casa um código qualquer (ex.: `pt-PT`, `es`, `EN-gb`) com um idioma suportado. */
function matchTag(tag: string): Locale | null {
  const normalized = tag.trim()
  if (!normalized) return null
  const exact = SUPPORTED_LOCALES.find(l => l.toLowerCase() === normalized.toLowerCase())
  if (exact) return exact
  const language = normalized.split('-')[0]!.toLowerCase()
  return SUPPORTED_LOCALES.find(l => splitLocale(l).language === language) ?? null
}

/** Interpreta `Accept-Language` respeitando os pesos `q`. */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null
  const entries = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';')
      const q = params.map(p => p.trim()).find(p => p.startsWith('q='))
      const weight = q ? Number.parseFloat(q.slice(2)) : 1
      return { tag: tag ?? '', weight: Number.isFinite(weight) ? weight : 0, index }
    })
    .filter(e => e.tag && e.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
  for (const entry of entries) {
    const match = matchTag(entry.tag)
    if (match) return match
  }
  return null
}

export interface LocaleSources {
  /** `users.locale` do usuário autenticado. */
  userLocale?: string | null
  /** Header `X-Locale` (idioma atual do @nuxtjs/i18n). */
  xLocale?: string | null
  /** Header `Accept-Language`. */
  acceptLanguage?: string | null
}

/**
 * Prioridade (seção 8.1): preferência do usuário → X-Locale → Accept-Language → padrão.
 * Valores fora da lista são ignorados, nunca geram erro.
 */
export function resolveLocale(sources: LocaleSources): Locale {
  if (isSupportedLocale(sources.userLocale)) return sources.userLocale
  if (isSupportedLocale(sources.xLocale)) return sources.xLocale
  return matchAcceptLanguage(sources.acceptLanguage) ?? DEFAULT_LOCALE
}
