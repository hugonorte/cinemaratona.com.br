/**
 * Ranking pessoal (ordem escolhida pelo usuário, até 100) e busca de filmes no TMDB.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const FIELDS = '{ position rating movie { id } }'
const M = {
  add: `mutation($i: GeneralMovieInput!) { addMovieToRanking(input: $i) ${FIELDS} }`,
  remove: `mutation($i: GeneralMovieInput!) { removeMovieFromRanking(input: $i) ${FIELDS} }`,
  reorder: `mutation($ids: [ID!]!) { reorderMovieRanking(movie_ids: $ids) ${FIELDS} }`,
}
const RANKING = `query($u: ID!) { movieRankingByUser(user_id: $u) ${FIELDS} }`
const SEARCH = 'query($q: String!, $p: Int) { searchMovies(query: $q, page: $p) { page total_pages results { id title original_title release_date poster_path } } }'

const movie = (id: number) => ({ i: { movie_id_from_api: String(id) } })
const ids = (list: Array<{ movie: { id: string } }>) => list.map(r => Number(r.movie.id))

async function positions(userId: string): Promise<number[][]> {
  const r = await rows<{ movie_id: number, position: number }>(
    'SELECT movie_id, position FROM user_rankings WHERE user_id = ? ORDER BY position',
    [userId],
  )
  return r.map(x => [Number(x.movie_id), x.position])
}

describe('ranking pessoal', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  it('começa vazio e é público', async () => {
    const res = await new TestClient().gql(RANKING, { u: s.user.id })
    expect(res.body.data.movieRankingByUser).toEqual([])
  })

  it('mutations exigem sessão', async () => {
    const anon = new TestClient()
    expect((await anon.gql(M.add, movie(2601))).status).toBe(401)
    expect((await anon.gql(M.remove, movie(2601))).status).toBe(401)
    expect((await anon.gql(M.reorder, { ids: [] })).status).toBe(401)
  })

  it('adicionar vai para o fim, é idempotente e grava o filme no MySQL', async () => {
    for (const id of [2601, 2602, 2603]) await s.client.gql(M.add, movie(id))
    const again = await s.client.gql(M.add, movie(2602))
    expect(ids(again.body.data.addMovieToRanking)).toEqual([2601, 2602, 2603])
    expect(again.body.data.addMovieToRanking.map((r: any) => r.position)).toEqual([1, 2, 3])
    expect(await rows('SELECT tmdb_id FROM movies WHERE tmdb_id = 2603')).toHaveLength(1)
  })

  it('entrar no ranking gera um registro no feed (uma vez por filme)', async () => {
    const feed = await new TestClient().gql(
      'query($u: ID!) { userActivity(user_id: $u, limit: 10) { items { type movie { id } } } }',
      { u: s.user.id },
    )
    // 2602 foi adicionado duas vezes acima: um registro só.
    expect(feed.body.data.userActivity.items).toEqual([
      { type: 'RANKING', movie: { id: '2603' } },
      { type: 'RANKING', movie: { id: '2602' } },
      { type: 'RANKING', movie: { id: '2601' } },
    ])
  })

  it('traz a nota que o dono deu ao filme', async () => {
    await s.client.gql('mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }', { i: { movie_id_from_api: '2602', rating: 9 } })
    const res = await new TestClient().gql(RANKING, { u: s.user.id })
    expect(res.body.data.movieRankingByUser.map((r: any) => r.rating)).toEqual([null, 9, null])
  })

  it('reordenar grava a nova ordem completa (sem registro no feed)', async () => {
    const before = await rows('SELECT 1 FROM user_activities WHERE user_id = ?', [s.user.id])
    const res = await s.client.gql(M.reorder, { ids: ['2603', '2601', '2602'] })
    expect(ids(res.body.data.reorderMovieRanking)).toEqual([2603, 2601, 2602])
    expect(await positions(s.user.id)).toEqual([[2603, 1], [2601, 2], [2602, 3]])
    expect(await rows('SELECT 1 FROM user_activities WHERE user_id = ?', [s.user.id])).toHaveLength(before.length)
  })

  it.each([
    [['2603', '2601']], // falta um
    [['2603', '2601', '2602', '2604']], // sobra um
    [['2603', '2601', '2601']], // repetido
  ])('ordem que não bate com o ranking (%j) → BAD_USER_INPUT, nada muda', async (order) => {
    const res = await s.client.gql(M.reorder, { ids: order })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
    expect(await positions(s.user.id)).toEqual([[2603, 1], [2601, 2], [2602, 3]])
  })

  it('remover fecha o buraco (posições 1..N) e é idempotente', async () => {
    const before = await rows('SELECT 1 FROM user_activities WHERE user_id = ?', [s.user.id])
    await s.client.gql(M.remove, movie(2601))
    const res = await s.client.gql(M.remove, movie(2601))
    expect(ids(res.body.data.removeMovieFromRanking)).toEqual([2603, 2602])
    expect(await positions(s.user.id)).toEqual([[2603, 1], [2602, 2]])
    // Remover não entra no feed.
    expect(await rows('SELECT 1 FROM user_activities WHERE user_id = ?', [s.user.id])).toHaveLength(before.length)
  })

  it('no máximo 100 filmes', async () => {
    const full = await loggedInClient()
    const db = await testDb()
    // 100 filmes e posições gravados direto no banco (sem chamar o TMDB 100 vezes).
    const now = '2026-12-13 12:00:00.000'
    const movieIds = Array.from({ length: 100 }, (_, i) => 2700 + i)
    await db.query(
      'INSERT IGNORE INTO movies (tmdb_id, original_title, origin_country_json, tmdb_payload, fetched_at, created_at, updated_at) VALUES ?',
      [movieIds.map(id => [id, `Filme ${id}`, '[]', '{}', now, now, now])],
    )
    await db.query(
      'INSERT IGNORE INTO movie_translations (tmdb_id, locale, title, source_locale, fetched_at, created_at, updated_at) VALUES ?',
      [movieIds.map(id => [id, 'pt-BR', `Filme ${id}`, 'pt-BR', now, now, now])],
    )
    await db.query(
      'INSERT INTO user_rankings (user_id, movie_id, position, created_at, updated_at) VALUES ?',
      [movieIds.map((id, i) => [full.user.id, id, i + 1, now, now])],
    )
    const res = await full.client.gql(M.add, movie(2800))
    expect(res.body.errors![0]).toMatchObject({ message: 'O ranking já tem 100 filmes. Remova um para adicionar outro.', extensions: { code: 'BAD_USER_INPUT' } })
    expect(await rows('SELECT 1 FROM user_rankings WHERE user_id = ?', [full.user.id])).toHaveLength(100)
    // Um filme que já está no ranking continua "adicionável" (idempotente), mesmo cheio.
    expect((await full.client.gql(M.add, movie(2700))).body.errors).toBeUndefined()
  })

  it('ranking de usuário inexistente → NOT_FOUND', async () => {
    const res = await new TestClient().gql(RANKING, { u: '0193b3c2-0000-7000-8000-00000000dead' })
    expect(res.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
  })
})

describe('busca de filmes', () => {
  it('busca no TMDB no idioma da requisição, sem gravar nada', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(SEARCH, { q: '  Sint  ' })
    const page = res.body.data.searchMovies
    expect(page).toMatchObject({ page: 1, total_pages: 2 })
    expect(page.results).toHaveLength(20)
    expect(page.results[0]).toEqual({ id: '2501', title: 'Filme Sintético 2501', original_title: 'Synthetic Movie 2501', release_date: '2020-01-01', poster_path: '/default-2501.jpg' })
    const req = tmdb().requests.find(r => r.path === '/search/movie')!
    expect(req.query).toMatchObject({ query: 'Sint', language: 'pt-BR', include_adult: 'false', page: '1' })
    expect(await rows('SELECT tmdb_id FROM movies WHERE tmdb_id = 2501')).toHaveLength(0)
  })

  it('segunda página e busca sem resultados', async () => {
    const p2 = await new TestClient().gql(SEARCH, { q: 'sint', p: 2 })
    expect(p2.body.data.searchMovies.results).toHaveLength(5)
    const none = await new TestClient().gql(SEARCH, { q: 'nada disso' })
    expect(none.body.data.searchMovies).toEqual({ page: 1, total_pages: 0, results: [] })
  })

  it.each(['a', ' ', 'x'.repeat(101)])('busca inválida (%j) → BAD_USER_INPUT sem chamar o TMDB', async (q) => {
    tmdb().reset()
    const res = await new TestClient().gql(SEARCH, { q })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
    expect(tmdb().count('/search/movie')).toBe(0)
  })

  it('TMDB fora do ar → TMDB_UNAVAILABLE', async () => {
    tmdb().config.unavailable = true
    try {
      const res = await new TestClient().gql(SEARCH, { q: 'sint' })
      expect(res.body.errors![0]!.extensions!.code).toBe('TMDB_UNAVAILABLE')
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})
