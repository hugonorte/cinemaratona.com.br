/** Dica rápida: gêneros do MySQL e descoberta no TMDB (gênero + streaming + nota ≥ 8). */
import { describe, expect, it } from 'vitest'
import { resetDiscoveryCache } from '../../server/graphql/resolvers/discovery.resolvers.ts'
import { TestClient } from '../helpers/app.ts'
import { rows } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const TIP = 'query($g: ID!, $p: ID!) { quickTip(genre_id: $g, provider_id: $p) { page total_pages results { id title vote_average release_date } } }'

describe('gêneros', () => {
  it('banco vazio: sincroniza com o TMDB uma vez e devolve por nome, no idioma', async () => {
    tmdb().reset()
    const pt = await new TestClient().gql('{ movieGenres { id name } }')
    expect(pt.body.data.movieGenres.map((g: any) => g.name)).toEqual(['Ação', 'Aventura', 'Comédia', 'Drama'])
    expect(tmdb().count('/genre/movie/list')).toBe(3)
    const en = await new TestClient().gql('{ movieGenres { name } }', {}, { 'x-locale': 'en-US' })
    expect(en.body.data.movieGenres.map((g: any) => g.name)).toEqual(['Action', 'Adventure', 'Comedy', 'Drama'])
    expect(tmdb().count('/genre/movie/list')).toBe(3)
  })
})

describe('quickTip', () => {
  it('chama /discover/movie com gênero, streaming no BR (assinatura), nota ≥ 8 e ≥ 250 votos', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(TIP, { g: '35', p: '8' })
    expect(res.body.data.quickTip.results).toEqual([
      { id: '2611', title: 'Filme Sintético 2611', vote_average: 8.7, release_date: '2020-01-01' },
      { id: '2612', title: 'Filme Sintético 2612', vote_average: 8.4, release_date: '2020-01-01' },
      { id: '2613', title: 'Filme Sintético 2613', vote_average: 8.1, release_date: '2020-01-01' },
    ])
    const req = tmdb().requests.find(r => r.path === '/discover/movie')!
    expect(req.query).toMatchObject({
      'language': 'pt-BR',
      'with_genres': '35',
      'watch_region': 'BR',
      'with_watch_providers': '8',
      'with_watch_monetization_types': 'flatrate',
      'vote_average.gte': '8',
      'vote_count.gte': '250',
      'sort_by': 'vote_average.desc',
    })
    // Nada é gravado.
    expect(await rows('SELECT tmdb_id FROM movies WHERE tmdb_id = 2611')).toHaveLength(0)
  })

  it('sem filmes para a combinação: lista vazia', async () => {
    const res = await new TestClient().gql(TIP, { g: '18', p: '337' })
    expect(res.body.data.quickTip).toEqual({ page: 1, total_pages: 0, results: [] })
  })

  it.each([
    ['35', '9999'], // streaming fora da lista
    ['abc', '8'], // gênero inválido
  ])('entrada inválida (gênero %s, streaming %s) → BAD_USER_INPUT sem chamar o TMDB', async (g, p) => {
    tmdb().reset()
    const res = await new TestClient().gql(TIP, { g, p })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
    expect(tmdb().count('/discover/movie')).toBe(0)
  })

  it('TMDB fora do ar → TMDB_UNAVAILABLE', async () => {
    resetDiscoveryCache()
    tmdb().config.unavailable = true
    try {
      const res = await new TestClient().gql(TIP, { g: '35', p: '8' })
      expect(res.body.errors![0]!.extensions!.code).toBe('TMDB_UNAVAILABLE')
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})
