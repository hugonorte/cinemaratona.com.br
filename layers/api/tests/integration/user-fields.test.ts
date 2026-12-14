import { beforeAll, describe, expect, it } from 'vitest'
import { setQueryListener } from '../../server/db/client.ts'
import { uuidv7 } from '../../server/lib/ids.ts'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const ME_FULL = `query {
  me {
    id email locale
    friends { id name email }
    friendRequestsSent { id user_id friend_id status user { id } friend { id name } }
    friendRequestsReceived { id user_id friend_id status }
    recommendations { id reason score user_id recommended_user_id recommendedUser { id name } }
  }
}`

let ana: Session
let bruno: Session
let carla: Session
let davi: Session

const now = '2026-12-12 10:00:00.000'
async function friendship(userId: string, friendId: string, status: string) {
  await (await testDb()).query(
    'INSERT INTO friendships (id, user_id, friend_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [uuidv7(), userId, friendId, status, now, now],
  )
}

beforeAll(async () => {
  ana = await loggedInClient({ name: 'Ana' })
  bruno = await loggedInClient({ name: 'Bruno' })
  carla = await loggedInClient({ name: 'Carla' })
  davi = await loggedInClient({ name: 'Davi' })
  await friendship(ana.user.id, bruno.user.id, 'accepted') // Ana segue Bruno
  await friendship(bruno.user.id, ana.user.id, 'accepted') // Bruno segue Ana
  await friendship(carla.user.id, ana.user.id, 'accepted') // Carla segue Ana (Ana não segue Carla)
  await friendship(ana.user.id, davi.user.id, 'pending') // Ana pediu a Davi
  await friendship(davi.user.id, carla.user.id, 'blocked')
  await (await testDb()).query(
    'INSERT INTO friend_recommendations (id, user_id, recommended_user_id, reason, score, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [uuidv7(), ana.user.id, davi.user.id, 'gosto parecido', 42, now, now],
  )
})

describe('campos de User', () => {
  it('friends = quem o usuário segue (só a direção user_id → friend_id)', async () => {
    const res = await ana.client.gql(ME_FULL)
    const friends = res.body.data.me.friends.map((f: any) => f.name).sort()
    expect(friends).toEqual(['Bruno'])
    const carlaRes = await carla.client.gql(ME_FULL)
    expect(carlaRes.body.data.me.friends.map((f: any) => f.name)).toEqual(['Ana'])
    // E-mail de terceiros nunca aparece.
    for (const f of res.body.data.me.friends) expect(f.email).toBeNull()

    const brunoRes = await bruno.client.gql(ME_FULL)
    expect(brunoRes.body.data.me.friends.map((f: any) => f.name)).toEqual(['Ana'])
  })

  it('pedidos enviados e recebidos (pending)', async () => {
    const res = await ana.client.gql(ME_FULL)
    expect(res.body.data.me.friendRequestsSent).toEqual([
      expect.objectContaining({ user_id: ana.user.id, friend_id: davi.user.id, status: 'pending', friend: { id: davi.user.id, name: 'Davi' } }),
    ])
    expect(res.body.data.me.friendRequestsReceived).toEqual([])
    const daviRes = await davi.client.gql(ME_FULL)
    expect(daviRes.body.data.me.friendRequestsReceived).toEqual([
      expect.objectContaining({ user_id: ana.user.id, friend_id: davi.user.id, status: 'pending' }),
    ])
  })

  it('recommendations do próprio usuário', async () => {
    const res = await ana.client.gql(ME_FULL)
    expect(res.body.data.me.recommendations).toEqual([
      expect.objectContaining({ reason: 'gosto parecido', score: 42, recommendedUser: { id: davi.user.id, name: 'Davi' } }),
    ])
  })

  it('email, locale e relações de OUTRO usuário vêm null / listas vazias', async () => {
    const res = await bruno.client.gql(`query {
      me { friends { id email locale friends { id } friendRequestsSent { id } recommendations { id } } }
    }`)
    const anaSeenByBruno = res.body.data.me.friends[0]
    expect(anaSeenByBruno).toEqual({ id: ana.user.id, email: null, locale: null, friends: [], friendRequestsSent: [], recommendations: [] })
  })

  it('me: email e locale visíveis para o próprio usuário', async () => {
    const res = await ana.client.gql(ME_FULL)
    expect(res.body.data.me).toMatchObject({ id: ana.user.id, email: ana.user.email, locale: 'PT_BR' })
  })

  it('me de usuário apagado → UNAUTHENTICATED', async () => {
    const gone = await loggedInClient()
    await (await testDb()).query('DELETE FROM users WHERE id = ?', [gone.user.id])
    const res = await gone.client.gql('{ me { id } }')
    expect(res.status).toBe(401)
    expect(res.body.errors![0]!.extensions!.code).toBe('UNAUTHENTICATED')
  })

  it('updateMyLocale exige autenticação e só aceita valores do enum', async () => {
    expect((await new TestClient().gql('mutation { updateMyLocale(locale: ES_ES) { id } }')).status).toBe(401)
    const bad = await ana.client.gql('mutation { updateMyLocale(locale: FR_FR) { id } }')
    expect(bad.body.errors?.length).toBeGreaterThan(0)
    const ok = await davi.client.gql('mutation { updateMyLocale(locale: ES_ES) { locale } }')
    expect(ok.body.data.updateMyLocale.locale).toBe('ES_ES')
  })

  it('relações resolvidas via DataLoader: sem consulta dentro de laço', async () => {
    const queries: string[] = []
    setQueryListener(q => queries.push(q))
    try {
      // friends → friends → friendRequestsSent: os mesmos loaders atendem vários pais de uma vez.
      await ana.client.gql('{ me { friends { id friends { id } friendRequestsSent { id friend { id } } } } }')
    }
    finally {
      setQueryListener(null)
    }
    const friendshipQueries = queries.filter(q => q.includes('`friendships`'))
    // 1 para os amigos de Ana; os amigos dos amigos vêm vazios (não são o próprio usuário).
    expect(friendshipQueries.length).toBeLessThanOrEqual(2)
  })
})
