/** Curtidas em reviews e os itens que elas geram no feed dos dois usuários. */
import { beforeAll, describe, expect, it } from 'vitest'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { count, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const M = {
  review: 'mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }',
  like: 'mutation($r: ID!) { likeReview(review_id: $r) { id likes_count liked_by_viewer } }',
  unlike: 'mutation($r: ID!) { unlikeReview(review_id: $r) { id likes_count liked_by_viewer } }',
}
const FEED = 'query($u: ID!) { userActivity(user_id: $u, limit: 10) { items { type movie { id } target_user { username } } } }'
const REVIEWS = 'query($u: ID!) { reviewsByUser(user_id: $u) { items { id likes_count liked_by_viewer } } }'

describe('curtir reviews', () => {
  let autor: Session
  let fa: Session
  let outro: Session
  let reviewId: string
  let autorUsername: string
  let faUsername: string

  beforeAll(async () => {
    autor = await loggedInClient({ name: 'Autora Review' })
    fa = await loggedInClient({ name: 'Fã Review' })
    outro = await loggedInClient({ name: 'Outro Fã' })
    reviewId = (await autor.client.gql(M.review, { i: { movie_id_from_api: '2951', rating: 9, review: 'Lindo.' } })).body.data.createReview.id
    autorUsername = (await autor.client.gql('{ me { username } }')).body.data.me.username
    faUsername = (await fa.client.gql('{ me { username } }')).body.data.me.username
  })

  it('exige sessão; não dá para curtir a própria review', async () => {
    expect((await new TestClient().gql(M.like, { r: reviewId })).status).toBe(401)
    const own = await autor.client.gql(M.like, { r: reviewId })
    expect(own.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
  })

  it('curtir conta, é idempotente e gera um item no feed de cada um', async () => {
    const res = await fa.client.gql(M.like, { r: reviewId })
    expect(res.body.data.likeReview).toEqual({ id: reviewId, likes_count: 1, liked_by_viewer: true })
    await fa.client.gql(M.like, { r: reviewId })
    await outro.client.gql(M.like, { r: reviewId })
    expect(await count('review_likes', 'review_id = ?', [reviewId])).toBe(2)

    const faFeed = (await new TestClient().gql(FEED, { u: fa.user.id })).body.data.userActivity.items
    expect(faFeed).toEqual([{ type: 'REVIEW_LIKE', movie: { id: '2951' }, target_user: { username: autorUsername } }])
    const autorFeed = (await new TestClient().gql(FEED, { u: autor.user.id })).body.data.userActivity.items
    expect(autorFeed.filter((i: any) => i.type === 'REVIEW_LIKED').map((i: any) => i.target_user.username)).toHaveLength(2)
    expect(autorFeed[1]).toEqual({ type: 'REVIEW_LIKED', movie: { id: '2951' }, target_user: { username: faUsername } })
  })

  it('total e liked_by_viewer na lista de reviews, por quem pergunta', async () => {
    const asFa = (await fa.client.gql(REVIEWS, { u: autor.user.id })).body.data.reviewsByUser.items[0]
    expect(asFa).toEqual({ id: reviewId, likes_count: 2, liked_by_viewer: true })
    const anon = (await new TestClient().gql(REVIEWS, { u: autor.user.id })).body.data.reviewsByUser.items[0]
    expect(anon).toEqual({ id: reviewId, likes_count: 2, liked_by_viewer: false })
  })

  it('descurtir e curtir de novo não repete itens no feed', async () => {
    const un = await fa.client.gql(M.unlike, { r: reviewId })
    expect(un.body.data.unlikeReview).toEqual({ id: reviewId, likes_count: 1, liked_by_viewer: false })
    await fa.client.gql(M.like, { r: reviewId })
    expect(await count('user_activities', 'user_id = ? AND type = ?', [fa.user.id, 'review_like'])).toBe(1)
    expect(await count('user_activities', 'user_id = ? AND type = ?', [autor.user.id, 'review_liked'])).toBe(2)
  })

  it('review privada ou inexistente → NOT_FOUND', async () => {
    await (await testDb()).query('UPDATE reviews SET visibility = ? WHERE id = ?', ['private', reviewId])
    try {
      const res = await outro.client.gql(M.like, { r: reviewId })
      expect(res.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
    }
    finally {
      await (await testDb()).query('UPDATE reviews SET visibility = ? WHERE id = ?', ['public', reviewId])
    }
    const missing = await fa.client.gql(M.like, { r: '0193b3c2-0000-7000-8000-00000000dead' })
    expect(missing.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
  })
})
