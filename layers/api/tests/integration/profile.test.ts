/**
 * Perfil público: username, seguir, favoritos, histórico (feed), reviews e ranking.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createUser } from '../../server/services/user.service.ts'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { count, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const M = {
  follow: 'mutation($u: ID!) { followUser(user_id: $u) { id followers_count followed_by_viewer } }',
  unfollow: 'mutation($u: ID!) { unfollowUser(user_id: $u) { id followers_count followed_by_viewer } }',
  fav: 'mutation($i: GeneralMovieInput!) { markMovieAsFavorite(input: $i) { movie_id user_id } }',
  unfav: 'mutation($i: GeneralMovieInput!) { unmarkMovieAsFavorite(input: $i) { movie_id user_id } }',
  watched: 'mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }',
  review: 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id rating review } }',
}
const Q = {
  byUsername: 'query($n: String!) { userByUsername(username: $n) { id name username email following_count followers_count followed_by_viewer } }',
  me: '{ me { id username } }',
  activity: `query($u: ID!, $o: Int, $l: Int) {
    userActivity(user_id: $u, offset: $o, limit: $l) {
      has_more items { id type created_at rating movie { id title } target_user { id username } }
    }
  }`,
  favorites: 'query($u: ID!, $o: Int, $l: Int) { favoriteMoviesByUser(user_id: $u, offset: $o, limit: $l) { total has_more movies { id } } }',
  checkFav: 'query($u: ID!, $m: ID!) { checkUserFavoritedMovie(user_id: $u, movie_id: $m) }',
  reviews: 'query($u: ID!, $o: Int, $l: Int) { reviewsByUser(user_id: $u, offset: $o, limit: $l) { total has_more items { rating review created_at updated_at movie { id title } } } }',
}

const movie = (id: number) => ({ i: { movie_id_from_api: String(id) } })

describe('username', () => {
  it('quando omitido em chamadas internas, é gerado a partir do nome sem acentos e desempata repetidos', async () => {
    const a = await createUser({ name: 'João  da Silva!', email: `joao1.${Date.now()}@example.test`, password: 'SenhaSegura123!', locale: 'pt-BR' })
    const b = await createUser({ name: 'Joao da Silva', email: `joao2.${Date.now()}@example.test`, password: 'SenhaSegura123!', locale: 'pt-BR' })
    expect(a.username).toBe('joao-da-silva')
    expect(b.username).toBe('joao-da-silva-2')
  })

  it('quando omitido, nome sem letras nem números vira "cinefilo"', async () => {
    const u = await createUser({ name: '★★★', email: `estrelas.${Date.now()}@example.test`, password: 'SenhaSegura123!', locale: 'pt-BR' })
    expect(u.username).toMatch(/^cinefilo(-\d+)?$/)
  })

  it('userByUsername: público, sem diferenciar maiúsculas, e null se não existir', async () => {
    const s = await loggedInClient({ name: 'Perfil Publico', username: 'perfil_publico' })
    const anon = new TestClient()
    const res = await anon.gql(Q.byUsername, { n: 'PERFIL_Publico' })
    expect(res.body.data.userByUsername).toMatchObject({ id: s.user.id, username: 'perfil_publico', email: null })
    expect((await anon.gql(Q.byUsername, { n: 'nao-existe' })).body.data.userByUsername).toBeNull()
  })

  it('userByUsername com formato inválido → BAD_USER_INPUT', async () => {
    const res = await new TestClient().gql(Q.byUsername, { n: 'com espaço' })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })
})

describe('seguir', () => {
  let a: Session
  let b: Session
  let bUsername: string
  beforeAll(async () => {
    a = await loggedInClient({ name: 'Seguidora' })
    b = await loggedInClient({ name: 'Seguido' })
    bUsername = (await b.client.gql(Q.me)).body.data.me.username
  })

  it('exige autenticação e não permite seguir a si mesmo', async () => {
    expect((await new TestClient().gql(M.follow, { u: b.user.id })).status).toBe(401)
    const self = await a.client.gql(M.follow, { u: a.user.id })
    expect(self.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })

  it('usuário inexistente → NOT_FOUND', async () => {
    const res = await a.client.gql(M.follow, { u: '0193b3c2-0000-7000-8000-00000000dead' })
    expect(res.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
  })

  it('A segue B: B vira amigo de A e A vira seguidor de B (idempotente, um registro no histórico)', async () => {
    const first = await a.client.gql(M.follow, { u: b.user.id })
    expect(first.body.data.followUser).toEqual({ id: b.user.id, followers_count: 1, followed_by_viewer: true })
    await a.client.gql(M.follow, { u: b.user.id })
    expect(await count('friendships', 'user_id = ? AND friend_id = ? AND status = ?', [a.user.id, b.user.id, 'accepted'])).toBe(1)
    expect(await count('user_activities', 'user_id = ? AND type = ?', [a.user.id, 'follow'])).toBe(1)

    const seenByA = await a.client.gql(Q.byUsername, { n: bUsername })
    expect(seenByA.body.data.userByUsername).toMatchObject({ followers_count: 1, following_count: 0, followed_by_viewer: true })
    // Para B, A não é "amigo" (B não segue A).
    const seenByB = await b.client.gql(Q.byUsername, { n: bUsername })
    expect(seenByB.body.data.userByUsername.followed_by_viewer).toBe(false)
    const me = await a.client.gql('{ me { following_count friends { id } } }')
    expect(me.body.data.me).toEqual({ following_count: 1, friends: [{ id: b.user.id }] })
  })

  it('o histórico de A mostra o usuário seguido', async () => {
    const res = await new TestClient().gql(Q.activity, { u: a.user.id })
    expect(res.body.data.userActivity.items[0]).toMatchObject({ type: 'FOLLOW', movie: null, target_user: { id: b.user.id, username: bUsername } })
  })

  it('unfollowUser desfaz (idempotente)', async () => {
    const res = await a.client.gql(M.unfollow, { u: b.user.id })
    expect(res.body.data.unfollowUser).toEqual({ id: b.user.id, followers_count: 0, followed_by_viewer: false })
    expect((await a.client.gql(M.unfollow, { u: b.user.id })).body.errors).toBeUndefined()
  })

  it('bloqueio em qualquer direção impede followUser (FORBIDDEN)', async () => {
    const x = await loggedInClient()
    const y = await loggedInClient()
    const db = await testDb()
    const now = new Date()

    // Y bloqueia X → X não pode seguir Y.
    await db.query(
      'INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['0193b3c2-0000-7000-8000-00000000b101', y.user.id, x.user.id, 'blocked', now, now],
    )
    const blockedByTarget = await x.client.gql(M.follow, { u: y.user.id })
    expect(blockedByTarget.status).toBe(403)
    expect(blockedByTarget.body.errors![0]!.extensions!.code).toBe('FORBIDDEN')
    expect(await count('friendships', 'user_id = ? AND friend_id = ?', [x.user.id, y.user.id])).toBe(0)

    // Y também não pode seguir X (bloqueio na própria direção).
    const blockedBySelf = await y.client.gql(M.follow, { u: x.user.id })
    expect(blockedBySelf.status).toBe(403)
    expect(blockedBySelf.body.errors![0]!.extensions!.code).toBe('FORBIDDEN')
  })
})

describe('favoritos', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  it('marcar exige autenticação; marcar e desmarcar são idempotentes', async () => {
    expect((await new TestClient().gql(M.fav, movie(2001))).status).toBe(401)
    await s.client.gql(M.fav, movie(2001))
    await s.client.gql(M.fav, movie(2001))
    expect(await count('user_favorite_movies', 'user_id = ?', [s.user.id])).toBe(1)
    expect(await count('user_activities', 'user_id = ? AND type = ?', [s.user.id, 'favorite'])).toBe(1)
    expect((await new TestClient().gql(Q.checkFav, { u: s.user.id, m: '2001' })).body.data.checkUserFavoritedMovie).toBe(true)

    await s.client.gql(M.unfav, movie(2001))
    await s.client.gql(M.unfav, movie(2001))
    expect(await count('user_favorite_movies', 'user_id = ?', [s.user.id])).toBe(0)
    expect((await new TestClient().gql(Q.checkFav, { u: s.user.id, m: '2001' })).body.data.checkUserFavoritedMovie).toBe(false)
  })

  it('favoriteMoviesByUser pagina de 5 em 5, do mais recente para o mais antigo', async () => {
    const ids = [2011, 2012, 2013, 2014, 2015, 2016, 2017]
    for (const id of ids) await s.client.gql(M.fav, movie(id))
    const anon = new TestClient()
    const p1 = (await anon.gql(Q.favorites, { u: s.user.id })).body.data.favoriteMoviesByUser
    expect(p1.total).toBe(7)
    expect(p1.has_more).toBe(true)
    expect(p1.movies.map((m: any) => Number(m.id))).toEqual([2017, 2016, 2015, 2014, 2013])
    const p2 = (await anon.gql(Q.favorites, { u: s.user.id, o: 5 })).body.data.favoriteMoviesByUser
    expect(p2.has_more).toBe(false)
    expect(p2.movies.map((m: any) => Number(m.id))).toEqual([2012, 2011])
  })

  it('limit fora da faixa → BAD_USER_INPUT', async () => {
    const res = await new TestClient().gql(Q.favorites, { u: s.user.id, l: 51 })
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })
})

describe('histórico (feed) e reviews', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
    await s.client.gql(M.watched, movie(2101))
    await s.client.gql(M.fav, movie(2102))
    await s.client.gql(M.review, { i: { movie_id_from_api: '2103', rating: 7 } })
    await s.client.gql(M.review, { i: { movie_id_from_api: '2104', rating: 9, review: 'Obra-prima.' } })
    // Mesma nota e mesmo texto: não entra de novo no histórico.
    await s.client.gql(M.review, { i: { movie_id_from_api: '2104', rating: 9, review: 'Obra-prima.' } })
    await s.client.gql(M.review, { i: { movie_id_from_api: '2105', rating: 10, review: 'Perfeito.' } })
    await s.client.gql(M.watched, movie(2106))
  })

  it('feed: 5 itens mais recentes primeiro, com "ver mais"', async () => {
    const anon = new TestClient()
    const p1 = (await anon.gql(Q.activity, { u: s.user.id })).body.data.userActivity
    expect(p1.has_more).toBe(true)
    expect(p1.items.map((i: any) => [i.type, Number(i.movie.id), i.rating])).toEqual([
      ['WATCHED', 2106, null],
      ['REVIEW', 2105, 10],
      ['REVIEW', 2104, 9],
      ['RATING', 2103, 7],
      ['FAVORITE', 2102, null],
    ])
    const p2 = (await anon.gql(Q.activity, { u: s.user.id, o: 5 })).body.data.userActivity
    expect(p2.has_more).toBe(false)
    expect(p2.items.map((i: any) => i.type)).toEqual(['WATCHED'])
    expect(p2.items[0].movie.title).toBe('Filme Sintético 2101')
  })

  it('itens privados do histórico não aparecem para os outros', async () => {
    await (await testDb()).query('UPDATE user_activities SET visibility = ? WHERE user_id = ? AND movie_id = ?', ['private', s.user.id, 2106])
    const anon = (await new TestClient().gql(Q.activity, { u: s.user.id })).body.data.userActivity
    expect(anon.items[0].movie.id).toBe('2105')
    const own = (await s.client.gql(Q.activity, { u: s.user.id })).body.data.userActivity
    expect(own.items[0].movie.id).toBe('2106')
  })

  it('reviewsByUser traz só reviews com texto, mais recentes primeiro', async () => {
    const r = (await new TestClient().gql(Q.reviews, { u: s.user.id })).body.data.reviewsByUser
    expect(r.total).toBe(2)
    expect(r.has_more).toBe(false)
    expect(r.items.map((i: any) => [Number(i.movie.id), i.rating, i.review])).toEqual([
      [2105, 10, 'Perfeito.'],
      [2104, 9, 'Obra-prima.'],
    ])
  })
})
