/**
 * Listas abertas pelos números do perfil: assistidos, "quero ver" (com streamings),
 * avaliados (com e sem texto) e quem o usuário segue.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { setQueryListener } from '../../server/db/client.ts'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const LIST = `query($u: ID!, $l: UserMovieList!, $o: Int, $n: Int) {
  userMovieList(user_id: $u, list: $l, offset: $o, limit: $n) { total has_more movies { id streaming_br { providers { id } } } }
}`
const RATED = 'query($u: ID!, $o: Int, $n: Int) { ratedMoviesByUser(user_id: $u, offset: $o, limit: $n) { total has_more items { rating review movie { id } } } }'
const FOLLOWING = 'query($u: ID!, $o: Int, $n: Int) { followingByUser(user_id: $u, offset: $o, limit: $n) { total has_more items { name username email followed_by_viewer } } }'

const movie = (id: number) => ({ i: { movie_id_from_api: String(id) } })
const M = {
  watched: 'mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }',
  toWatch: 'mutation($i: GeneralMovieInput!) { markMovieAsMovieToBeWatched(input: $i) { movie_id } }',
  review: 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }',
  follow: 'mutation($u: ID!) { followUser(user_id: $u) { id } }',
}

describe('assistidos e "quero ver"', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
    for (const id of [2901, 2902, 2903]) await s.client.gql(M.watched, movie(id))
    for (const id of [2911, 2912, 2914]) await s.client.gql(M.toWatch, movie(id))
  })

  it('paginam do mais recente para o mais antigo, com total', async () => {
    const anon = new TestClient()
    const p1 = (await anon.gql(LIST, { u: s.user.id, l: 'WATCHED', n: 2 })).body.data.userMovieList
    expect(p1).toMatchObject({ total: 3, has_more: true })
    expect(p1.movies.map((m: any) => m.id)).toEqual(['2903', '2902'])
    const p2 = (await anon.gql(LIST, { u: s.user.id, l: 'WATCHED', o: 2, n: 2 })).body.data.userMovieList
    expect(p2).toMatchObject({ total: 3, has_more: false })
    expect(p2.movies.map((m: any) => m.id)).toEqual(['2901'])
  })

  it('"quero ver" traz os streamings de cada filme, numa consulta só ao banco', async () => {
    const queries: string[] = []
    setQueryListener(q => queries.push(q))
    let res
    try {
      res = await new TestClient().gql(LIST, { u: s.user.id, l: 'TO_WATCH', n: 10 })
    }
    finally {
      setQueryListener(null)
    }
    const list = res.body.data.userMovieList
    expect(list.movies.map((m: any) => [m.id, m.streaming_br.providers.map((p: any) => p.id)])).toEqual([
      ['2914', ['8', '307', '167']],
      ['2912', ['8', '307', '167']],
      ['2911', []], // ID ímpar: não está em streaming no Brasil (mock)
    ])
    expect(queries.filter(q => q.includes('`providers_br_json`'))).toHaveLength(1)
  })

  it('streamings vencidos de vários filmes: renova só os vencidos', async () => {
    await (await testDb()).query("UPDATE movies SET providers_br_fetched_at = '2020-01-01 00:00:00.000' WHERE tmdb_id IN (2912, 2914)")
    tmdb().reset()
    await new TestClient().gql(LIST, { u: s.user.id, l: 'TO_WATCH', n: 10 })
    expect(tmdb().count('/movie/2912/watch/providers')).toBe(1)
    expect(tmdb().count('/movie/2914/watch/providers')).toBe(1)
    expect(tmdb().count('/movie/2911/watch/providers')).toBe(0)
  })
})

describe('avaliados', () => {
  it('traz notas com e sem texto (reviewsByUser continua só com texto)', async () => {
    const s = await loggedInClient()
    await s.client.gql(M.review, { i: { movie_id_from_api: '2921', rating: 6 } })
    await s.client.gql(M.review, { i: { movie_id_from_api: '2922', rating: 9, review: 'Ótimo.' } })
    const rated = (await new TestClient().gql(RATED, { u: s.user.id })).body.data.ratedMoviesByUser
    expect(rated).toMatchObject({ total: 2, has_more: false })
    expect(rated.items).toEqual([
      { rating: 9, review: 'Ótimo.', movie: { id: '2922' } },
      { rating: 6, review: null, movie: { id: '2921' } },
    ])
    const withText = await new TestClient().gql('query($u: ID!) { reviewsByUser(user_id: $u) { total } }', { u: s.user.id })
    expect(withText.body.data.reviewsByUser.total).toBe(1)
  })
})

describe('amigos (quem o usuário segue)', () => {
  let ana: Session
  let bia: Session
  let caio: Session
  beforeAll(async () => {
    ana = await loggedInClient({ name: 'Ana Lista', username: 'ana_lista' })
    bia = await loggedInClient({ name: 'Bia Lista', username: 'bia_lista' })
    caio = await loggedInClient({ name: 'Caio Lista', username: 'caio_lista' })
    await ana.client.gql(M.follow, { u: caio.user.id })
    await ana.client.gql(M.follow, { u: bia.user.id })
    await bia.client.gql(M.follow, { u: caio.user.id })
  })

  it('lista pública, por nome, sem dados privados', async () => {
    const res = (await new TestClient().gql(FOLLOWING, { u: ana.user.id })).body.data.followingByUser
    expect(res).toEqual({
      total: 2,
      has_more: false,
      items: [
        { name: 'Bia Lista', username: 'bia_lista', email: null, followed_by_viewer: false },
        { name: 'Caio Lista', username: 'caio_lista', email: null, followed_by_viewer: false },
      ],
    })
  })

  it('followed_by_viewer de cada item é de quem pergunta', async () => {
    const res = (await bia.client.gql(FOLLOWING, { u: ana.user.id })).body.data.followingByUser
    expect(res.items.map((u: any) => [u.username, u.followed_by_viewer])).toEqual([['bia_lista', false], ['caio_lista', true]])
  })

  it('pagina e responde NOT_FOUND para usuário inexistente', async () => {
    const p1 = (await new TestClient().gql(FOLLOWING, { u: ana.user.id, n: 1 })).body.data.followingByUser
    expect(p1).toMatchObject({ total: 2, has_more: true })
    const missing = await new TestClient().gql(FOLLOWING, { u: '0193b3c2-0000-7000-8000-00000000dead' })
    expect(missing.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
  })
})

describe('busca de usuários', () => {
  const SEARCH = 'query($q: String!, $n: Int) { searchUsers(query: $q, limit: $n) { total has_more items { name username email followed_by_viewer } } }'
  let eu: Session

  beforeAll(async () => {
    eu = await loggedInClient({ name: 'Usuária Buscadora', username: 'usuaria_buscadora' })
    await loggedInClient({ name: 'Joana Bússola', username: 'joana_bussola' })
    await loggedInClient({ name: 'João Bussola', username: 'joao_bussola' })
    const alvo = await loggedInClient({ name: 'Outro Nome', username: 'bussola' })
    await eu.client.gql(M.follow, { u: alvo.user.id })
  })

  it('exige sessão', async () => {
    expect((await new TestClient().gql(SEARCH, { q: 'bussola' })).status).toBe(401)
  })

  it('busca por nome e username, sem acento/maiúscula; username exato primeiro; sem o próprio usuário', async () => {
    const res = (await eu.client.gql(SEARCH, { q: 'BUSSOLA' })).body.data.searchUsers
    expect(res.total).toBe(3)
    expect(res.items.map((u: any) => [u.username, u.followed_by_viewer, u.email])).toEqual([
      ['bussola', true, null],
      ['joana_bussola', false, null],
      ['joao_bussola', false, null],
    ])
    const self = (await eu.client.gql(SEARCH, { q: 'buscadora' })).body.data.searchUsers
    expect(self).toEqual({ total: 0, has_more: false, items: [] })
  })

  it('aceita @username e pagina', async () => {
    const res = (await eu.client.gql(SEARCH, { q: '@joa', n: 1 })).body.data.searchUsers
    expect(res).toMatchObject({ total: 2, has_more: true })
  })

  it('curingas do LIKE são texto, não padrão', async () => {
    const res = (await eu.client.gql(SEARCH, { q: '%_' })).body.data.searchUsers
    expect(res.total).toBe(0)
  })

  it.each(['a', '@b', 'x'.repeat(61)])('busca inválida (%j) → BAD_USER_INPUT', async (q) => {
    const res = await eu.client.gql(SEARCH, { q })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })
})
