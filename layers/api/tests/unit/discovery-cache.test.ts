import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  enforceRateLimit: vi.fn(),
  getMovieListPage: vi.fn(),
  discoverMovies: vi.fn(),
}))

vi.mock('../../server/lib/ratelimit.ts', () => ({ enforceRateLimit: mocks.enforceRateLimit }))
vi.mock('../../server/services/movie-list.service.ts', () => ({ getMovieListPage: mocks.getMovieListPage }))
vi.mock('../../server/services/tmdb.service.ts', () => ({
  discoverMovies: mocks.discoverMovies,
  fetchPersonName: vi.fn(),
  searchMovies: vi.fn(),
}))

import { discoveryResolvers, resetDiscoveryCache } from '../../server/graphql/resolvers/discovery.resolvers.ts'

const PAGE = {
  page: 1,
  totalPages: 3,
  results: [{ id: 100, title: 'Filme Teste', genre_ids: [28] }],
}

function makeCtx(locale: 'pt-BR' | 'en-US' = 'pt-BR', ip = '10.0.0.1') {
  return {
    ip,
    locale,
    loaders: {
      genreNamesByLocale: { load: vi.fn().mockResolvedValue(new Map([[28, 'Ação']])) },
    },
  } as any
}

describe('cache em memória de discovery (movieList e quickTip)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetDiscoveryCache()
    mocks.enforceRateLimit.mockResolvedValue(undefined)
  })

  it('movieList reaproveita resultado em cache sem chamar enforceRateLimit nem TMDB novamente', async () => {
    mocks.getMovieListPage.mockResolvedValue(PAGE)
    const query = discoveryResolvers.Query!.movieList as Function

    const first = await query({}, { filter: { genre_id: '28', sort: 'RATING' }, page: 1 }, makeCtx())
    const second = await query({}, { filter: { sort: 'RATING', genre_id: '28' }, page: 1 }, makeCtx('pt-BR', '10.0.0.2'))

    expect(first.results[0].id).toBe('100')
    expect(second.results[0].id).toBe('100')
    expect(mocks.getMovieListPage).toHaveBeenCalledTimes(1)
    expect(mocks.enforceRateLimit).toHaveBeenCalledTimes(1)
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith('tmdbSearchIp', '10.0.0.1')
  })

  it('movieList separa cache por idioma e por página', async () => {
    mocks.getMovieListPage.mockResolvedValue(PAGE)
    const query = discoveryResolvers.Query!.movieList as Function

    await query({}, { filter: { list: 'POPULAR' }, page: 1 }, makeCtx('pt-BR'))
    await query({}, { filter: { list: 'POPULAR' }, page: 1 }, makeCtx('en-US'))
    await query({}, { filter: { list: 'POPULAR' }, page: 2 }, makeCtx('pt-BR'))

    expect(mocks.getMovieListPage).toHaveBeenCalledTimes(3)
    expect(mocks.enforceRateLimit).toHaveBeenCalledTimes(3)
  })

  it('movieList não guarda falha do TMDB no cache', async () => {
    mocks.getMovieListPage.mockResolvedValueOnce(null).mockResolvedValueOnce(PAGE)
    const query = discoveryResolvers.Query!.movieList as Function

    await expect(query({}, { filter: { genre_id: '28' }, page: 1 }, makeCtx())).rejects.toMatchObject({ code: 'TMDB_UNAVAILABLE' })
    const recovered = await query({}, { filter: { genre_id: '28' }, page: 1 }, makeCtx())
    expect(recovered.results[0].id).toBe('100')
    expect(mocks.getMovieListPage).toHaveBeenCalledTimes(2)
  })

  it('quickTip reaproveita resultado em cache sem chamar enforceRateLimit nem TMDB novamente', async () => {
    mocks.discoverMovies.mockResolvedValue(PAGE)
    const query = discoveryResolvers.Query!.quickTip as Function

    const first = await query({}, { genre_id: '28', provider_id: '8', page: 1 }, makeCtx())
    const second = await query({}, { genre_id: '28', provider_id: '8', page: 1 }, makeCtx('pt-BR', '10.0.0.2'))

    expect(first.results[0].id).toBe('100')
    expect(second.results[0].id).toBe('100')
    expect(mocks.discoverMovies).toHaveBeenCalledTimes(1)
    expect(mocks.enforceRateLimit).toHaveBeenCalledTimes(1)
  })

  it('quickTip não guarda falha do TMDB no cache', async () => {
    mocks.discoverMovies.mockResolvedValueOnce(null).mockResolvedValueOnce(PAGE)
    const query = discoveryResolvers.Query!.quickTip as Function

    await expect(query({}, { genre_id: '28', provider_id: '8', page: 1 }, makeCtx())).rejects.toMatchObject({ code: 'TMDB_UNAVAILABLE' })
    const recovered = await query({}, { genre_id: '28', provider_id: '8', page: 1 }, makeCtx())
    expect(recovered.results[0].id).toBe('100')
    expect(mocks.discoverMovies).toHaveBeenCalledTimes(2)
  })
})
