import { and, asc, count, eq, inArray, like, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { friendRecommendations, friendships, users } from '../db/schema.ts'
import type { UserRow } from '../db/schema.ts'
import { forbidden, MESSAGES, notFound } from '../graphql/errors.ts'
import type { Page } from '../graphql/validation.ts'
import { toPage } from '../lib/pagination.ts'
import type { PageResult } from '../lib/pagination.ts'
import { uuidv7 } from '../lib/ids.ts'

type FriendshipRow = typeof friendships.$inferSelect
type RecommendationRow = typeof friendRecommendations.$inferSelect

function group<T>(ids: readonly string[], rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>(ids.map(id => [id, []]))
  for (const row of rows) map.get(key(row))?.push(row)
  return map
}

/**
 * "Seguir" (num sentido só): a linha `user_id → friend_id` com status `accepted` significa que
 * user_id segue friend_id. Para quem segue, o outro é "amigo"; para o seguido, é "seguidor".
 */

/** Quem cada usuário segue ("amigos"), em duas consultas, por nome. */
export async function friendsOfUsers(ids: readonly string[]): Promise<Map<string, UserRow[]>> {
  const result = new Map<string, UserRow[]>(ids.map(id => [id, []]))
  if (ids.length === 0) return result
  const edges = await getDb()
    .select({ userId: friendships.userId, friendId: friendships.friendId })
    .from(friendships)
    .where(and(eq(friendships.status, 'accepted'), inArray(friendships.userId, [...ids])))

  const otherIds = [...new Set(edges.map(e => e.friendId))]
  if (otherIds.length === 0) return result
  const others = await getDb().select().from(users).where(inArray(users.id, otherIds)).orderBy(users.name)
  const order = new Map(others.map((u, i) => [u.id, i]))
  const byId = new Map(others.map(u => [u.id, u]))
  for (const e of edges) {
    const user = byId.get(e.friendId)
    if (user) result.get(e.userId)?.push(user)
  }
  for (const list of result.values()) list.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  return result
}

async function countEdges(ids: readonly string[], side: 'userId' | 'friendId'): Promise<Map<string, number>> {
  const result = new Map<string, number>(ids.map(id => [id, 0]))
  if (ids.length === 0) return result
  const column = friendships[side]
  const rows = await getDb()
    .select({ id: column, n: count() })
    .from(friendships)
    .where(and(eq(friendships.status, 'accepted'), inArray(column, [...ids])))
    .groupBy(column)
  for (const r of rows) result.set(r.id, Number(r.n))
  return result
}

/** Página de quem o usuário segue ("amigos"), por nome. Pública, como os totais. */
export async function listFollowingPage(ownerId: string, page: Page): Promise<PageResult<UserRow> & { total: number }> {
  const [owner] = await getDb().select({ id: users.id }).from(users).where(eq(users.id, ownerId)).limit(1)
  if (!owner) throw notFound(MESSAGES.userNotFound)
  const where = and(eq(friendships.status, 'accepted'), eq(friendships.userId, ownerId))
  const [[totals], rows] = await Promise.all([
    getDb().select({ n: count() }).from(friendships).where(where),
    getDb()
      .select({ u: users })
      .from(friendships)
      .innerJoin(users, eq(users.id, friendships.friendId))
      .where(where)
      .orderBy(users.name, users.id)
      .limit(page.limit + 1)
      .offset(page.offset),
  ])
  return { total: Number(totals?.n ?? 0), ...toPage(rows.map(r => r.u), page.limit) }
}

/** Quantas pessoas cada usuário segue. */
export const followingCounts = (ids: readonly string[]) => countEdges(ids, 'userId')
/** Quantos seguidores cada usuário tem. */
export const followerCounts = (ids: readonly string[]) => countEdges(ids, 'friendId')

/** Escapa os curingas do LIKE (% e _) e a própria barra. */
function likeEscape(value: string): string {
  return value.replace(/[\\%_]/g, c => `\\${c}`)
}

/**
 * Busca apenas entre os amigos que `viewerId` segue (status `accepted`), por nome ou username.
 * Nunca retorna usuários fora da rede de quem `viewerId` segue.
 */
export async function searchFollowing(
  viewerId: string,
  term: string,
  page: Page,
): Promise<PageResult<UserRow> & { total: number }> {
  const pattern = `%${likeEscape(term)}%`
  const handle = term.replace(/^@/, '').toLowerCase()
  const where = and(
    eq(friendships.status, 'accepted'),
    eq(friendships.userId, viewerId),
    or(like(users.name, pattern), like(users.username, `%${likeEscape(handle)}%`)),
  )
  const [[totals], rows] = await Promise.all([
    getDb()
      .select({ n: count() })
      .from(friendships)
      .innerJoin(users, eq(users.id, friendships.friendId))
      .where(where),
    getDb()
      .select({ u: users })
      .from(friendships)
      .innerJoin(users, eq(users.id, friendships.friendId))
      .where(where)
      .orderBy(
        sql`case when ${users.username} = ${handle} then 0 when ${users.username} like ${`${likeEscape(handle)}%`} then 1 else 2 end`,
        asc(users.name),
        asc(users.id),
      )
      .limit(page.limit + 1)
      .offset(page.offset),
  ])
  return { total: Number(totals?.n ?? 0), ...toPage(rows.map(r => r.u), page.limit) }
}

/** Quais de `targetIds` o `followerId` segue. */
export async function followedAmong(followerId: string, targetIds: readonly string[]): Promise<Set<string>> {
  if (targetIds.length === 0) return new Set()
  const rows = await getDb()
    .select({ id: friendships.friendId })
    .from(friendships)
    .where(and(
      eq(friendships.status, 'accepted'),
      eq(friendships.userId, followerId),
      inArray(friendships.friendId, [...targetIds]),
    ))
  return new Set(rows.map(r => r.id))
}

/**
 * A passa a seguir B na hora (sem pedido). Um pedido antigo A→B (pending) vira `accepted`.
 * Retorna true se a relação é nova (para registrar no histórico).
 */
export async function follow(followerId: string, targetId: string): Promise<boolean> {
  const db = getDb()
  const rows = await db
    .select({ userId: friendships.userId, status: friendships.status })
    .from(friendships)
    .where(or(
      and(eq(friendships.userId, followerId), eq(friendships.friendId, targetId)),
      and(eq(friendships.userId, targetId), eq(friendships.friendId, followerId)),
    ))
    .limit(2)
  if (rows.some(r => r.status === 'blocked')) throw forbidden(MESSAGES.followBlocked)
  if (rows.some(r => r.userId === followerId && r.status === 'accepted')) return false
  const now = new Date()
  await db
    .insert(friendships)
    .values({ id: uuidv7(), userId: followerId, friendId: targetId, status: 'accepted', createdAt: now, updatedAt: now })
    .onDuplicateKeyUpdate({ set: { status: 'accepted', updatedAt: now } })
  return true
}

/** Deixa de seguir (só a direção follower → target). Idempotente. */
export async function unfollow(followerId: string, targetId: string): Promise<void> {
  await getDb()
    .delete(friendships)
    .where(and(
      eq(friendships.userId, followerId),
      eq(friendships.friendId, targetId),
      eq(friendships.status, 'accepted'),
    ))
}

export async function pendingSentByUsers(ids: readonly string[]): Promise<Map<string, FriendshipRow[]>> {
  if (ids.length === 0) return new Map()
  const rows = await getDb().select().from(friendships)
    .where(and(eq(friendships.status, 'pending'), inArray(friendships.userId, [...ids])))
    .orderBy(friendships.createdAt)
  return group(ids, rows, r => r.userId)
}

export async function pendingReceivedByUsers(ids: readonly string[]): Promise<Map<string, FriendshipRow[]>> {
  if (ids.length === 0) return new Map()
  const rows = await getDb().select().from(friendships)
    .where(and(eq(friendships.status, 'pending'), inArray(friendships.friendId, [...ids])))
    .orderBy(friendships.createdAt)
  return group(ids, rows, r => r.friendId)
}

export async function recommendationsByUsers(ids: readonly string[]): Promise<Map<string, RecommendationRow[]>> {
  if (ids.length === 0) return new Map()
  const rows = await getDb().select().from(friendRecommendations)
    .where(inArray(friendRecommendations.userId, [...ids]))
    .orderBy(friendRecommendations.createdAt)
  return group(ids, rows, r => r.userId)
}

/**
 * Amizade para a visibilidade `friends`: os dois se seguem (linhas `accepted` nas DUAS direções).
 * Seguir alguém sozinho não dá acesso aos itens `friends` dele.
 */
export async function areFriends(a: string, b: string): Promise<boolean> {
  if (a === b) return false
  const [row] = await getDb()
    .select({ n: count() })
    .from(friendships)
    .where(and(
      eq(friendships.status, 'accepted'),
      or(
        and(eq(friendships.userId, a), eq(friendships.friendId, b)),
        and(eq(friendships.userId, b), eq(friendships.friendId, a)),
      ),
    ))
  return Number(row?.n ?? 0) === 2
}
