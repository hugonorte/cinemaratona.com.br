import { describe, expect, it } from 'vitest'
import { discoverParams, RATING_MIN_VOTES } from '../../server/services/movie-list.service.ts'

describe('discoverParams', () => {
  it('padrão: mais populares primeiro', () => {
    expect(discoverParams({})).toEqual({ sort_by: 'popularity.desc' })
  })

  it('combina pessoa, gênero, ano, país e streaming (assinatura, Brasil)', () => {
    expect(discoverParams({ castId: 31, crewId: 525, genreId: 28, year: 2020, country: 'BR', providerId: 8 })).toEqual({
      with_cast: '31',
      with_crew: '525',
      with_genres: '28',
      primary_release_year: '2020',
      with_origin_country: 'BR',
      with_watch_providers: '8',
      watch_region: 'BR',
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
    })
  })

  it('ordem por nota exige um mínimo de votos', () => {
    expect(discoverParams({ genreId: 18, sort: 'rating' })).toMatchObject({
      sort_by: 'vote_average.desc',
      'vote_count.gte': String(RATING_MIN_VOTES),
    })
  })

  it('ordem por lançamento recente não traz filmes futuros', () => {
    expect(discoverParams({ sort: 'newest' }, new Date('2026-12-14T12:00:00Z'))).toEqual({
      sort_by: 'primary_release_date.desc',
      'primary_release_date.lte': '2026-12-14',
    })
  })
})
