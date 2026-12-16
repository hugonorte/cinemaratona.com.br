/**
 * Listagem genérica (movieList): critérios combináveis via /discover/movie ou lista pronta do
 * TMDB; criteria traz os nomes para o título. Cenários do mock: ver tests/mocks/tmdb-server.ts.
 */
import { describe, expect, it } from 'vitest'
import { fetchPersonName, resetPersonNameCache } from '../../server/services/tmdb.service.ts'
import { TestClient } from '../helpers/app.ts'
import { rows } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const LIST = `query($f: MovieListFilter!, $p: Int) {
  movieList(filter: $f, page: $p) {
    page total_pages
    results { id title poster_path vote_average genres { id name } }
    criteria {
      list year country sort
      cast { id name } crew { id name } genre { id name } provider { id name }
    }
  }
}`
const lastDiscover = () => tmdb().requests.filter(r => r.path === '/discover/movie').at(-1)!.query

describe('movieList', () => {
  it('ator: filmes do elenco (discover) e o nome da pessoa no idioma da requisição', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(LIST, { f: { cast_id: '10011' } })
    expect(res.body.errors).toBeUndefined()
    const data = res.body.data.movieList
    expect(data.results.map((m: { id: string }) => m.id)).toEqual(['1001', '2801', '2802'])
    expect(data.results[1]).toMatchObject({ title: 'Filme Sintético 2801', poster_path: '/default-2801.jpg', genres: [] })
    expect(data.criteria).toMatchObject({ cast: { id: '10011', name: 'Ator Um 1001' }, crew: null, list: null })
    expect(lastDiscover()).toMatchObject({ with_cast: '10011', sort_by: 'popularity.desc', language: 'pt-BR', include_adult: 'false', page: '1' })
    expect(tmdb().requests.find(r => r.path === '/person/10011')!.query).toMatchObject({ language: 'pt-BR' })
    // Nada é gravado.
    expect(await rows('SELECT tmdb_id FROM movies')).toHaveLength(0)
  })

  it('nome da pessoa é reaproveitado entre requisições (não repete /person no TMDB)', async () => {
    resetPersonNameCache()
    tmdb().reset()
    for (let i = 0; i < 3; i++) {
      const res = await new TestClient().gql(LIST, { f: { cast_id: '10011' } })
      expect(res.body.data.movieList.criteria.cast).toEqual({ id: '10011', name: 'Ator Um 1001' })
    }
    expect(tmdb().requests.filter(r => r.path === '/person/10011')).toHaveLength(1)
  })

  it('o cache do nome da pessoa é separado por idioma', async () => {
    resetPersonNameCache()
    tmdb().reset()
    await new TestClient().gql(LIST, { f: { cast_id: '10011' } }, { 'x-locale': 'pt-BR' })
    await new TestClient().gql(LIST, { f: { cast_id: '10011' } }, { 'x-locale': 'en-US' })
    const langs = tmdb().requests.filter(r => r.path === '/person/10011').map(r => r.query.language)
    expect(langs).toEqual(['pt-BR', 'en-US'])
  })

  it('falha do TMDB e pessoa inexistente não ficam presas no cache do nome', async () => {
    resetPersonNameCache()
    tmdb().reset()
    const calls = (id: number) => tmdb().requests.filter(r => r.path === `/person/${id}`).length
    tmdb().config.unavailable = true
    try {
      expect(await fetchPersonName(10011, 'pt-BR')).toBeNull()
    }
    finally {
      tmdb().config.unavailable = false
    }
    // O cliente do TMDB repete uma vez em 5xx: conta só o que acontece depois da falha.
    const afterFailure = calls(10011)
    expect(await fetchPersonName(10011, 'pt-BR')).toBe('Ator Um 1001')
    expect(calls(10011)).toBe(afterFailure + 1)
    // 404: pode passar a existir depois; não é guardado.
    expect(await fetchPersonName(99_999_991, 'pt-BR')).toBeNull()
    expect(await fetchPersonName(99_999_991, 'pt-BR')).toBeNull()
    expect(calls(99_999_991)).toBe(2)
  })

  it('critérios combinados viram um só /discover/movie; gênero e streaming com nome', async () => {
    tmdb().reset()
    await new TestClient().gql('{ movieGenres { id } }') // grava os nomes dos gêneros
    const res = await new TestClient().gql(LIST, {
      f: { crew_id: '10018', genre_id: '28', year: 2021, provider_id: '8', country: 'us', sort: 'RATING' },
    })
    expect(res.body.errors).toBeUndefined()
    expect(lastDiscover()).toMatchObject({
      with_crew: '10018',
      with_genres: '28',
      primary_release_year: '2021',
      with_watch_providers: '8',
      watch_region: 'BR',
      with_origin_country: 'US',
      sort_by: 'vote_average.desc',
    })
    expect(res.body.data.movieList.criteria).toMatchObject({
      crew: { name: 'Diretora 1001' },
      genre: { id: '28', name: 'Ação' },
      provider: { id: '8', name: 'Netflix' },
      year: 2021,
      country: 'US',
      sort: 'RATING',
    })
  })

  it('paginação: 20 por página; a 2ª traz o restante', async () => {
    const client = new TestClient()
    const p1 = await client.gql(LIST, { f: { genre_id: '99' } })
    expect(p1.body.data.movieList).toMatchObject({ page: 1, total_pages: 2 })
    expect(p1.body.data.movieList.results).toHaveLength(20)
    const p2 = await client.gql(LIST, { f: { genre_id: '99' }, p: 2 })
    expect(p2.body.data.movieList.results.map((m: { id: string }) => m.id)).toEqual(['2921', '2922', '2923', '2924', '2925'])
  })

  it.each([
    ['NOW_PLAYING', '/movie/now_playing', '2851'],
    ['TOP_RATED', '/movie/top_rated', '2751'],
  ])('lista pronta %s usa %s (região BR), com gêneros no idioma', async (list, path, first) => {
    tmdb().reset()
    const res = await new TestClient().gql(LIST, { f: { list } })
    expect(res.body.errors).toBeUndefined()
    expect(res.body.data.movieList.results[0]).toMatchObject({ id: first, genres: [{ id: '35', name: 'Comédia' }] })
    expect(res.body.data.movieList.criteria.list).toBe(list)
    expect(tmdb().requests.find(r => r.path === path)!.query).toMatchObject({ region: 'BR', language: 'pt-BR', page: '1' })
  })

  it.each([
    [{ list: 'POPULAR', genre_id: '28' }, 'lista pronta + outro critério'],
    [{ cast_id: 'abc' }, 'ID inválido'],
    [{ year: 1500 }, 'ano inválido'],
    [{ country: 'Brasil' }, 'país inválido'],
  ])('%o → BAD_USER_INPUT (%s)', async (f, _caso) => {
    tmdb().reset()
    const res = await new TestClient().gql(LIST, { f })
    expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'BAD_USER_INPUT' })
    expect(tmdb().requests).toHaveLength(0)
  })

  it('TMDB fora do ar → TMDB_UNAVAILABLE', async () => {
    tmdb().config.unavailable = true
    try {
      const res = await new TestClient().gql(LIST, { f: { genre_id: '28' } })
      expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'TMDB_UNAVAILABLE' })
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})
