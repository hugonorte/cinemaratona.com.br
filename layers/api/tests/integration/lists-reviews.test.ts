import { beforeAll, describe, expect, it } from 'vitest'
import { uuidv7 } from '../../server/lib/ids.ts'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { count, rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const M = {
  watched: 'mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id user_id } }',
  toWatch: 'mutation($i: GeneralMovieInput!) { markMovieAsMovieToBeWatched(input: $i) { movie_id user_id } }',
  review: 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id movie_id review rating user_id } }',
}
const Qs = {
  checkWatched: 'query($u: ID!, $m: ID!) { checkUserWatchedMovie(user_id: $u, movie_id: $m) }',
  checkList: 'query($u: ID!, $m: ID!) { checkUserAddedMovieToList(user_id: $u, movie_id: $m) }',
  watched: 'query($u: ID!) { watchedMoviesByUser(user_id: $u) { total movies { id movie_id_from_api title release_date poster } } }',
  toWatch: 'query($u: ID!) { getAllMoviesToBeWatched(user_id: $u) { total movies { id movie_id_from_api title release_date poster } } }',
  totalReviews: 'query($u: ID!) { TotalEvaluatedMoviesByUser(user_id: $u) { total user_id } }',
}

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

describe('marcações (assistidos e "quero assistir")', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  it('exigem autenticação (401) e ignoram qualquer user_id no input', async () => {
    const anon = await new TestClient().gql(M.watched, { i: { movie_id_from_api: '1001' } })
    expect(anon.status).toBe(401)
    const extra = await s.client.gql(M.watched, { i: { movie_id_from_api: '1001', user_id: uuidv7() } })
    // Campo inexistente no schema: erro de validação, nada é gravado.
    expect(extra.body.errors?.length).toBeGreaterThan(0)
    expect(extra.body.data?.markMovieAsWatched).toBeUndefined()
  })

  it('markMovieAsWatched grava com visibility public e é idempotente', async () => {
    const a = await s.client.gql(M.watched, { i: { movie_id_from_api: '1001' } })
    const b = await s.client.gql(M.watched, { i: { movie_id_from_api: '1001' } })
    expect(a.body.data.markMovieAsWatched).toEqual({ movie_id: '1001', user_id: s.user.id })
    expect(b.body.data.markMovieAsWatched).toEqual(a.body.data.markMovieAsWatched)
    const r = await rows('SELECT visibility FROM user_watched_movies WHERE user_id = ?', [s.user.id])
    expect(r).toEqual([{ visibility: 'public' }])
  })

  it('markMovieAsMovieToBeWatched é idempotente e não remove/adiciona em assistidos', async () => {
    await s.client.gql(M.toWatch, { i: { movie_id_from_api: '1002' } })
    await s.client.gql(M.toWatch, { i: { movie_id_from_api: '1002' } })
    await s.client.gql(M.toWatch, { i: { movie_id_from_api: '1001' } })
    expect(await count('movies_to_be_watched', 'user_id = ?', [s.user.id])).toBe(2)
    // Marcar como assistido não tira da lista "quero assistir".
    expect(await count('movies_to_be_watched', 'user_id = ? AND movie_id = 1001', [s.user.id])).toBe(1)
  })

  it('IDs de filme inválidos → BAD_USER_INPUT', async () => {
    for (const id of ['abc', '0', '-1']) {
      const r = await s.client.gql(M.watched, { i: { movie_id_from_api: id } })
      expect(r.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
    }
  })

  it('check* são leituras puras: true/false e nunca gravam', async () => {
    const moviesBefore = await count('movies')
    const yes = await new TestClient().gql(Qs.checkWatched, { u: s.user.id, m: '1001' })
    const no = await new TestClient().gql(Qs.checkWatched, { u: s.user.id, m: '1004' })
    const unknownMovie = await new TestClient().gql(Qs.checkWatched, { u: s.user.id, m: '777777' })
    expect(yes.body.data.checkUserWatchedMovie).toBe(true)
    expect(no.body.data.checkUserWatchedMovie).toBe(false)
    expect(unknownMovie.body.data.checkUserWatchedMovie).toBe(false)
    const list = await new TestClient().gql(Qs.checkList, { u: s.user.id, m: '1002' })
    expect(list.body.data.checkUserAddedMovieToList).toBe(true)
    expect(await count('movies')).toBe(moviesBefore)
    expect(tmdb().count('/movie/777777')).toBe(0)
  })

  it('check* com IDs inválidos → BAD_USER_INPUT', async () => {
    const r = await new TestClient().gql(Qs.checkWatched, { u: 'nao-uuid', m: '1001' })
    expect(r.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })

  it('listas: total, movies com movie_id_from_api, ordem decrescente de created_at, sem TMDB', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(Qs.toWatch, { u: s.user.id }, { 'x-locale': 'pt-BR' })
    expect(res.body.data.getAllMoviesToBeWatched.total).toBe(2)
    const movies = res.body.data.getAllMoviesToBeWatched.movies
    // 1001 foi adicionado por último.
    expect(movies.map((m: any) => m.movie_id_from_api)).toEqual(['1001', '1002'])
    expect(movies[0]).toEqual({ id: '1001', movie_id_from_api: '1001', title: 'O Rolo da Meia-Noite', release_date: '2021-05-14', poster: '/pt-best-1001.jpg' })
    expect(tmdb().requests).toHaveLength(0)
  })

  it('usuário inexistente → NOT_FOUND "Usuário não encontrado."', async () => {
    for (const q of [Qs.watched, Qs.toWatch, Qs.totalReviews]) {
      const r = await new TestClient().gql(q, { u: uuidv7() })
      expect(r.body.errors![0]).toMatchObject({ message: 'Usuário não encontrado.', extensions: { code: 'NOT_FOUND' } })
    }
  })
})

describe('createReview', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  it('exige autenticação', async () => {
    const r = await new TestClient().gql(M.review, { i: { movie_id_from_api: '1001', rating: 4 } })
    expect(r.status).toBe(401)
  })

  it.each([0, 11, -1])('nota fora da faixa (%s) → BAD_USER_INPUT com a mensagem padrão', async (rating) => {
    const r = await s.client.gql(M.review, { i: { movie_id_from_api: '1001', rating } })
    expect(r.body.errors![0]).toMatchObject({ message: 'A nota deve ser um inteiro de 1 a 10.', extensions: { code: 'BAD_USER_INPUT' } })
  })

  it('nota não inteira é rejeitada', async () => {
    const r = await s.client.gql(M.review, { i: { movie_id_from_api: '1001', rating: 4.5 } })
    expect(r.body.errors?.length).toBeGreaterThan(0)
    expect(r.body.data?.createReview).toBeUndefined()
  })

  it('cria, e reavaliar faz upsert mantendo o id; texto vazio vira null', async () => {
    const a = await s.client.gql(M.review, { i: { movie_id_from_api: '1001', rating: 4, review: '  Muito bom.  ' } })
    expect(a.body.data.createReview).toMatchObject({ movie_id: '1001', rating: 4, review: 'Muito bom.', user_id: s.user.id })
    const b = await s.client.gql(M.review, { i: { movie_id_from_api: '1001', rating: 2, review: '   ' } })
    expect(b.body.data.createReview).toMatchObject({ id: a.body.data.createReview.id, rating: 2, review: null })
    expect(await count('reviews', 'user_id = ?', [s.user.id])).toBe(1)
    // Não marca como assistido automaticamente.
    expect(await count('user_watched_movies', 'user_id = ?', [s.user.id])).toBe(0)
  })

  it('texto acima de 5.000 caracteres → BAD_USER_INPUT', async () => {
    const r = await s.client.gql(M.review, { i: { movie_id_from_api: '1001', rating: 3, review: 'x'.repeat(5001) } })
    expect(r.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })

  it('TotalEvaluatedMoviesByUser conta as reviews do usuário (corrige o bug atual)', async () => {
    await s.client.gql(M.review, { i: { movie_id_from_api: '1002', rating: 5 } })
    const r = await new TestClient().gql(Qs.totalReviews, { u: s.user.id })
    expect(r.body.data.TotalEvaluatedMoviesByUser).toEqual({ total: 2, user_id: s.user.id })
  })
})

describe('visibilidade (seção 9.3): 3 níveis × dono / amigo / seguidor / estranho / anônimo', () => {
  let owner: Session
  let friend: Session
  let follower: Session
  let stranger: Session
  const MOVIE_BY_LEVEL = { public: 1001, friends: 1002, private: 1003 } as const

  beforeAll(async () => {
    owner = await loggedInClient()
    friend = await loggedInClient()
    follower = await loggedInClient()
    stranger = await loggedInClient()
    for (const id of Object.values(MOVIE_BY_LEVEL)) {
      await owner.client.gql(M.watched, { i: { movie_id_from_api: String(id) } })
      await owner.client.gql(M.toWatch, { i: { movie_id_from_api: String(id) } })
      await owner.client.gql(M.review, { i: { movie_id_from_api: String(id), rating: 3 } })
    }
    const db = await testDb()
    for (const [level, id] of Object.entries(MOVIE_BY_LEVEL)) {
      for (const table of ['user_watched_movies', 'movies_to_be_watched', 'reviews']) {
        await db.query(`UPDATE ${table} SET visibility = ? WHERE user_id = ? AND movie_id = ?`, [level, owner.user.id, id])
      }
    }
    // Amigo: os dois se seguem. Seguidor: só segue o dono (não dá acesso a "friends").
    const now = '2026-12-12 00:00:00.000'
    for (const [from, to] of [[friend, owner], [owner, friend], [follower, owner]] as const) {
      await db.query(
        'INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv7(), from.user.id, to.user.id, 'accepted', now, now],
      )
    }
    // Pedido pendente do estranho: não dá acesso a "friends".
    await db.query(
      'INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv7(), stranger.user.id, owner.user.id, 'pending', now, now],
    )
  })

  const viewers = () => ({
    dono: owner.client,
    amigo: friend.client,
    seguidor: follower.client,
    estranho: stranger.client,
    anônimo: new TestClient(),
  })

  const expected: Record<string, Array<keyof typeof MOVIE_BY_LEVEL>> = {
    dono: ['public', 'friends', 'private'],
    amigo: ['public', 'friends'],
    seguidor: ['public'],
    estranho: ['public'],
    anônimo: ['public'],
  }

  it.each(Object.keys(expected))('%s: check*, listas e total respeitam a visibilidade', async (who) => {
    const client = viewers()[who as keyof ReturnType<typeof viewers>]
    const visible = expected[who]!
    for (const [level, id] of Object.entries(MOVIE_BY_LEVEL)) {
      const shouldSee = visible.includes(level as keyof typeof MOVIE_BY_LEVEL)
      const w = await client.gql(Qs.checkWatched, { u: owner.user.id, m: String(id) })
      const l = await client.gql(Qs.checkList, { u: owner.user.id, m: String(id) })
      expect(w.body.data.checkUserWatchedMovie, `${who} watched ${level}`).toBe(shouldSee)
      expect(l.body.data.checkUserAddedMovieToList, `${who} list ${level}`).toBe(shouldSee)
    }
    const expectedIds = visible.map(l => String(MOVIE_BY_LEVEL[l])).sort()
    const watched = await client.gql(Qs.watched, { u: owner.user.id })
    expect(watched.body.data.watchedMoviesByUser.total).toBe(visible.length)
    expect(watched.body.data.watchedMoviesByUser.movies.map((m: any) => m.id).sort()).toEqual(expectedIds)
    const toWatch = await client.gql(Qs.toWatch, { u: owner.user.id })
    expect(toWatch.body.data.getAllMoviesToBeWatched.total).toBe(visible.length)
    expect(toWatch.body.data.getAllMoviesToBeWatched.movies.map((m: any) => m.id).sort()).toEqual(expectedIds)
    const total = await client.gql(Qs.totalReviews, { u: owner.user.id })
    expect(total.body.data.TotalEvaluatedMoviesByUser.total).toBe(visible.length)
  })
})

describe('LIST_MAX_ITEMS', () => {
  it('limita os itens da lista, mas total traz a contagem completa', async () => {
    const s = await loggedInClient()
    for (const id of [2201, 2202, 2203]) await s.client.gql(M.watched, { i: { movie_id_from_api: String(id) } })
    process.env.LIST_MAX_ITEMS = '2'
    const { resetEnv } = await import('../../server/lib/env.ts')
    resetEnv()
    try {
      const r = await new TestClient().gql(Qs.watched, { u: s.user.id })
      expect(r.body.data.watchedMoviesByUser.total).toBe(3)
      expect(r.body.data.watchedMoviesByUser.movies).toHaveLength(2)
    }
    finally {
      delete process.env.LIST_MAX_ITEMS
      resetEnv()
    }
  })
})
