/**
 * Filmes relacionados (relatedMovies): ator principal → diretor → segundo ator → gênero, até 4,
 * guardados no MySQL (tmdb_lists, chave related:{id}) por idioma, com validade.
 * Cenário do mock para o filme 1001: ver RELATED em tests/mocks/tmdb-server.ts.
 */
import { describe, expect, it } from 'vitest'
import { TestClient } from '../helpers/app.ts'
import { rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const MOVIE = 'query($id: ID!) { movie(id: $id) { id } }'
const RELATED = 'query($id: ID!) { relatedMovies(movie_id: $id) { id title release_date poster_path } }'
const discoverCalls = () => tmdb().requests.filter(r => r.path === '/discover/movie').map(r => r.query)

describe('relatedMovies', () => {
  it('preenche na ordem da regra, sem o próprio filme e sem repetir; para ao completar 4', async () => {
    const client = new TestClient()
    await client.gql(MOVIE, { id: '1001' })
    tmdb().reset()
    const res = await client.gql(RELATED, { id: '1001' })
    expect(res.body.errors).toBeUndefined()
    expect(res.body.data.relatedMovies.map((m: { id: string }) => m.id)).toEqual(['2801', '2802', '2803', '2804'])
    expect(res.body.data.relatedMovies[0]).toEqual({ id: '2801', title: 'Filme Sintético 2801', release_date: '2020-01-01', poster_path: '/default-2801.jpg' })

    // Ator principal, diretora, segunda atriz e o 1º gênero; o 2º gênero não é consultado.
    const calls = discoverCalls()
    expect(calls.map(q => q.with_cast ?? q.with_crew ?? q.with_genres)).toEqual(['10011', '10018', '10012', '28'])
    expect(calls[0]).toMatchObject({ language: 'pt-BR', sort_by: 'popularity.desc', include_adult: 'false' })
    expect(await rows("SELECT locale FROM tmdb_lists WHERE list_key = 'related:1001'")).toEqual([{ locale: 'pt-BR' }])
  })

  it('outro idioma busca de novo; dentro da validade não chama o TMDB', async () => {
    const client = new TestClient()
    tmdb().reset()
    const en = await client.gql(RELATED, { id: '1001' }, { 'x-locale': 'en-US' })
    expect(en.body.data.relatedMovies[0].title).toBe('Synthetic Movie 2801')
    expect(discoverCalls()).toHaveLength(4)

    tmdb().reset()
    await client.gql(RELATED, { id: '1001' })
    await client.gql(RELATED, { id: '1001' }, { 'x-locale': 'en-US' })
    expect(discoverCalls()).toHaveLength(0)
  })

  it('TMDB fora do ar com a lista vencida: vale a última gravada', async () => {
    await (await testDb()).query("UPDATE tmdb_lists SET fetched_at = '2020-01-01 00:00:00.000' WHERE list_key = 'related:1001'")
    tmdb().config.unavailable = true
    try {
      const res = await new TestClient().gql(RELATED, { id: '1001' })
      expect(res.body.errors).toBeUndefined()
      expect(res.body.data.relatedMovies).toHaveLength(4)
    }
    finally {
      tmdb().config.unavailable = false
    }
  })

  it('filme ainda não gravado → lista vazia, sem chamar o TMDB', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(RELATED, { id: '2999' })
    expect(res.body.errors).toBeUndefined()
    expect(res.body.data.relatedMovies).toEqual([])
    expect(tmdb().requests).toHaveLength(0)
  })

  it('ID inválido → BAD_USER_INPUT', async () => {
    const res = await new TestClient().gql(RELATED, { id: 'abc' })
    expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'BAD_USER_INPUT' })
  })
})
