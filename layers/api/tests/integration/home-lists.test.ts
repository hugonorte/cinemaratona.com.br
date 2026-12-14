/** Listas da home (popular e top_rated do TMDB), guardadas no MySQL por idioma, com validade. */
import { describe, expect, it } from 'vitest'
import { TestClient } from '../helpers/app.ts'
import { rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const HOME = 'query($l: HomeMovieList!) { homeMovies(list: $l) { id title overview release_date poster_path vote_average genres { id name } } }'

describe('homeMovies', () => {
  it('POPULAR: /movie/popular (região BR, idioma da requisição), 20 filmes com gêneros no idioma', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(HOME, { l: 'POPULAR' })
    const list = res.body.data.homeMovies
    expect(list).toHaveLength(20)
    expect(list[0]).toEqual({
      id: '2701',
      title: 'Filme Sintético 2701',
      overview: 'Sinopse 2701',
      release_date: '2020-01-01',
      poster_path: '/default-2701.jpg',
      vote_average: 7.2,
      genres: [{ id: '35', name: 'Comédia' }],
    })
    expect(tmdb().requests.find(r => r.path === '/movie/popular')!.query).toMatchObject({ language: 'pt-BR', region: 'BR', page: '1' })
    // Só a lista fica no banco: os filmes não são gravados.
    expect(await rows('SELECT tmdb_id FROM movies WHERE tmdb_id = 2701')).toHaveLength(0)
  })

  it('TOP_RATED usa /movie/top_rated; cada idioma tem a sua lista', async () => {
    const pt = await new TestClient().gql(HOME, { l: 'TOP_RATED' })
    expect(pt.body.data.homeMovies[0]).toMatchObject({ id: '2751', vote_average: 8.6 })
    const en = await new TestClient().gql(HOME, { l: 'TOP_RATED' }, { 'x-locale': 'en-US' })
    expect(en.body.data.homeMovies[0]).toMatchObject({ title: 'Synthetic Movie 2751', genres: [{ name: 'Comedy' }] })
    expect(await rows("SELECT locale FROM tmdb_lists WHERE list_key = 'top_rated' ORDER BY locale")).toEqual([{ locale: 'en-US' }, { locale: 'pt-BR' }])
  })

  it('dentro da validade não chama o TMDB; vencida, busca de novo', async () => {
    tmdb().reset()
    await new TestClient().gql(HOME, { l: 'POPULAR' })
    expect(tmdb().count('/movie/popular')).toBe(0)
    await (await testDb()).query("UPDATE tmdb_lists SET fetched_at = '2020-01-01 00:00:00.000' WHERE list_key = 'popular'")
    await new TestClient().gql(HOME, { l: 'POPULAR' })
    expect(tmdb().count('/movie/popular')).toBe(1)
  })

  it('TMDB fora do ar: vale a última lista gravada; sem nenhuma, lista vazia (sem erro)', async () => {
    await (await testDb()).query("UPDATE tmdb_lists SET fetched_at = '2020-01-01 00:00:00.000'")
    tmdb().config.unavailable = true
    try {
      const stale = await new TestClient().gql(HOME, { l: 'POPULAR' })
      expect(stale.body.data.homeMovies).toHaveLength(20)
      const none = await new TestClient().gql(HOME, { l: 'POPULAR' }, { 'x-locale': 'es-ES' })
      expect(none.body.errors).toBeUndefined()
      expect(none.body.data.homeMovies).toEqual([])
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})
