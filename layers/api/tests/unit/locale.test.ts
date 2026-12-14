import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  fromGraphqlLocale,
  isSupportedLocale,
  matchAcceptLanguage,
  resolveLocale,
  toGraphqlLocale,
} from '../../server/lib/locale.ts'

describe('constantes de idioma', () => {
  it('lista fechada com pt-BR como padrão', () => {
    expect(SUPPORTED_LOCALES).toEqual(['pt-BR', 'en-US', 'es-ES'])
    expect(DEFAULT_LOCALE).toBe('pt-BR')
  })

  it('isSupportedLocale só aceita valores da lista', () => {
    expect(isSupportedLocale('en-US')).toBe(true)
    expect(isSupportedLocale('fr-FR')).toBe(false)
    expect(isSupportedLocale('pt-br')).toBe(false)
    expect(isSupportedLocale(undefined)).toBe(false)
  })
})

describe('matchAcceptLanguage', () => {
  it('casa variante exata', () => {
    expect(matchAcceptLanguage('es-ES,es;q=0.9')).toBe('es-ES')
  })
  it('casa pelo idioma quando a variante não é suportada', () => {
    expect(matchAcceptLanguage('pt-PT')).toBe('pt-BR')
    expect(matchAcceptLanguage('es-MX')).toBe('es-ES')
    expect(matchAcceptLanguage('en-GB')).toBe('en-US')
    expect(matchAcceptLanguage('en')).toBe('en-US')
  })
  it('respeita os pesos q', () => {
    expect(matchAcceptLanguage('fr-FR;q=1, es;q=0.5, en;q=0.8')).toBe('en-US')
  })
  it('retorna null se nada casar', () => {
    expect(matchAcceptLanguage('fr-FR, de')).toBeNull()
    expect(matchAcceptLanguage('')).toBeNull()
    expect(matchAcceptLanguage(undefined)).toBeNull()
  })
})

describe('resolveLocale (prioridade da seção 8.1)', () => {
  it('1) preferência do usuário vence o X-Locale', () => {
    expect(resolveLocale({ userLocale: 'es-ES', xLocale: 'en-US', acceptLanguage: 'pt-BR' })).toBe('es-ES')
  })
  it('2) X-Locale para anônimos', () => {
    expect(resolveLocale({ xLocale: 'en-US', acceptLanguage: 'es-ES' })).toBe('en-US')
  })
  it('X-Locale fora da lista é ignorado e vale o Accept-Language', () => {
    expect(resolveLocale({ xLocale: 'fr-FR', acceptLanguage: 'es-ES' })).toBe('es-ES')
  })
  it('3) Accept-Language pt-PT resulta em pt-BR', () => {
    expect(resolveLocale({ acceptLanguage: 'pt-PT' })).toBe('pt-BR')
  })
  it('4) sem nada, pt-BR', () => {
    expect(resolveLocale({})).toBe('pt-BR')
  })
  it('preferência de usuário inválida é ignorada', () => {
    expect(resolveLocale({ userLocale: 'xx-XX', xLocale: 'en-US' })).toBe('en-US')
  })
})

describe('mapeamento do enum GraphQL', () => {
  it('converte nos dois sentidos', () => {
    expect(toGraphqlLocale('pt-BR')).toBe('PT_BR')
    expect(toGraphqlLocale('en-US')).toBe('EN_US')
    expect(fromGraphqlLocale('ES_ES')).toBe('es-ES')
  })
})
