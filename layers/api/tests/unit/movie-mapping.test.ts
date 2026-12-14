import { describe, expect, it } from 'vitest'
import { movieResponse } from '../../../../tests/mocks/tmdb-server.ts'
import { buildMovieRows } from '../../server/services/movie.mapping.ts'
import type { TmdbMovie } from '../../server/services/tmdb.service.ts'

const fetchedAt = new Date('2026-12-12T12:00:00.000Z')
const rowsFor = (id: number) => buildMovieRows(movieResponse(id) as unknown as TmdbMovie, fetchedAt)

describe('dados neutros (seção 8.3)', () => {
  it('mapeia os campos de movies e remove translations/images do payload', () => {
    const { movie } = rowsFor(1001)
    expect(movie).toMatchObject({
      tmdbId: 1001,
      originalTitle: 'The Midnight Reel',
      originalLanguage: 'en',
      releaseDate: '2021-05-14',
      runtime: 118,
      voteAverage: 7.8,
      voteCount: 1200,
      originCountryJson: '["US"]',
      defaultPosterPath: '/default-1001.jpg',
      backdropPath: '/backdrop-1001.jpg',
      fetchedAt,
    })
    const payload = JSON.parse(movie.tmdbPayload)
    expect(payload.translations).toBeUndefined()
    expect(payload.images).toBeUndefined()
    expect(payload.title).toBe('The Midnight Reel')
  })

  it('release_date "" vira NULL', () => {
    expect(rowsFor(1003).movie.releaseDate).toBeNull()
  })

  it('gêneros na ordem do TMDB', () => {
    expect(rowsFor(1001).genres).toEqual([
      { movieId: 1001, genreId: 28, position: 0 },
      { movieId: 1001, genreId: 12, position: 1 },
    ])
  })
})

describe('traduções e fallback (seção 8.4)', () => {
  it('gera exatamente uma linha por idioma suportado', () => {
    const { translations } = rowsFor(1001)
    expect(translations.map(t => t.locale)).toEqual(['pt-BR', 'en-US', 'es-ES'])
  })

  it('tradução completa: textos do próprio idioma, sem fallback', () => {
    const byLocale = Object.fromEntries(rowsFor(1001).translations.map(t => [t.locale, t]))
    expect(byLocale['pt-BR']).toMatchObject({
      title: 'O Rolo da Meia-Noite',
      overview: 'Um projecionista descobre um rolo que muda o passado.',
      tagline: 'Cada quadro reescreve a história.',
      sourceLocale: 'pt-BR',
      isFallback: false,
    })
    expect(byLocale['es-ES']).toMatchObject({ title: 'La Bobina de Medianoche', sourceLocale: 'es-ES', isFallback: false })
    expect(byLocale['en-US']).toMatchObject({ title: 'The Midnight Reel', sourceLocale: 'en-US', isFallback: false })
  })

  it('sem sinopse em es-ES: overview = sinopse en-US e is_fallback = true', () => {
    const es = rowsFor(1002).translations.find(t => t.locale === 'es-ES')!
    expect(es.title).toBe('Puerto Silencioso')
    expect(es.overview).toBe('A lighthouse keeper waits for a ship that never arrives.')
    expect(es.isFallback).toBe(true)
    // Tagline não tem fallback.
    expect(es.tagline).toBeNull()
  })

  it('sem es-ES mas com es-MX: usa es-MX e source_locale = es-MX', () => {
    const es = rowsFor(1003).translations.find(t => t.locale === 'es-ES')!
    expect(es).toMatchObject({
      title: 'Ecos del Desierto',
      overview: 'Dos hermanos cruzan el desierto siguiendo una vieja señal de radio.',
      tagline: 'Escucha con atención.',
      sourceLocale: 'es-MX',
      isFallback: false,
    })
  })

  it('sem nenhuma tradução no idioma: título e sinopse en-US, com fallback', () => {
    const pt = rowsFor(1003).translations.find(t => t.locale === 'pt-BR')!
    expect(pt).toMatchObject({ title: 'Desert Echoes', sourceLocale: 'en-US', isFallback: true, tagline: null })
  })

  it('sem título em pt-BR e original_language = pt: usa original_title', () => {
    const pt = rowsFor(1004).translations.find(t => t.locale === 'pt-BR')!
    expect(pt.title).toBe('O Último Samba')
    expect(pt.sourceLocale).toBe('original')
    // A sinopse veio do en-US.
    expect(pt.overview).toBe('An old musician prepares his final carnival.')
    expect(pt.isFallback).toBe(true)
  })

  it('pôster por idioma: o de maior nota (desempate por votos) ou o padrão', () => {
    const t1001 = Object.fromEntries(rowsFor(1001).translations.map(t => [t.locale, t.posterPath]))
    expect(t1001['pt-BR']).toBe('/pt-best-1001.jpg')
    expect(t1001['en-US']).toBe('/en-1001.jpg')
    expect(t1001['es-ES']).toBe('/es-1001.jpg')
    const pt1004 = rowsFor(1004).translations.find(t => t.locale === 'pt-BR')!
    expect(pt1004.posterPath).toBe('/default-1004.jpg')
  })

  it('desempate do pôster pelo número de votos', () => {
    const base = movieResponse(1001) as any
    base.images.posters = [
      { file_path: '/a.jpg', iso_639_1: 'pt', vote_average: 5, vote_count: 1 },
      { file_path: '/b.jpg', iso_639_1: 'pt', vote_average: 5, vote_count: 9 },
    ]
    const pt = buildMovieRows(base, fetchedAt).translations.find(t => t.locale === 'pt-BR')!
    expect(pt.posterPath).toBe('/b.jpg')
  })

  it('en-US: tradução base e resposta principal dão o mesmo resultado', () => {
    const withEn = rowsFor(1001).translations.find(t => t.locale === 'en-US')!
    const base = movieResponse(1001) as any
    base.translations.translations = base.translations.translations.filter((t: any) => t.iso_639_1 !== 'en')
    const withoutEn = buildMovieRows(base, fetchedAt).translations.find(t => t.locale === 'en-US')!
    expect({ ...withoutEn }).toEqual({ ...withEn })
  })
})
