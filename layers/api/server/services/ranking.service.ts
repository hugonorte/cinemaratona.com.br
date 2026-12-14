/**
 * Ranking pessoal (top filmes do usuário, ordem escolhida por ele, até RANKING_MAX).
 * Posições sempre 1..N sem buracos: adicionar vai para o fim; remover e reordenar renumeram.
 * Toda escrita roda numa transação que trava as linhas do usuário (SELECT ... FOR UPDATE).
 */
import { and, asc, eq, inArray } from 'drizzle-orm'
import { getDb, withTransaction } from '../db/client.ts'
import type { Tx } from '../db/client.ts'
import { RANKING_MAX, reviews, userRankings } from '../db/schema.ts'
import { badInput, MESSAGES, notFound } from '../graphql/errors.ts'
import type { Locale } from '../lib/locale.ts'
import { recordActivity } from './activity.service.ts'
import { requireMovie } from './movie.service.ts'
import { findUserById } from './user.service.ts'

export interface RankingEntry {
  position: number
  movieId: number
  /** Nota que o dono do ranking deu ao filme (1–10), se deu. */
  rating: number | null
}

async function lockedIds(tx: Tx, userId: string): Promise<number[]> {
  const rows = await tx
    .select({ movieId: userRankings.movieId })
    .from(userRankings)
    .where(eq(userRankings.userId, userId))
    .orderBy(asc(userRankings.position))
    .for('update')
  return rows.map(r => r.movieId)
}

/** Grava `ids` como a ordem completa (posição = índice + 1). */
async function writeOrder(tx: Tx, userId: string, ids: readonly number[], now: Date): Promise<void> {
  for (const [i, movieId] of ids.entries()) {
    await tx
      .update(userRankings)
      .set({ position: i + 1, updatedAt: now })
      .where(and(eq(userRankings.userId, userId), eq(userRankings.movieId, movieId)))
  }
}

/** Ranking de um usuário (público), com a nota que ele deu a cada filme. */
export async function listRanking(ownerId: string): Promise<RankingEntry[]> {
  if (!(await findUserById(ownerId))) throw notFound(MESSAGES.userNotFound)
  const rows = await getDb()
    .select({ position: userRankings.position, movieId: userRankings.movieId })
    .from(userRankings)
    .where(eq(userRankings.userId, ownerId))
    .orderBy(asc(userRankings.position))
  if (rows.length === 0) return []
  const ratings = await getDb()
    .select({ movieId: reviews.movieId, rating: reviews.rating })
    .from(reviews)
    .where(and(eq(reviews.userId, ownerId), eq(reviews.visibility, 'public'), inArray(reviews.movieId, rows.map(r => r.movieId))))
  const byMovie = new Map(ratings.map(r => [r.movieId, r.rating]))
  return rows.map(r => ({ position: r.position, movieId: r.movieId, rating: byMovie.get(r.movieId) ?? null }))
}

/**
 * Adiciona no fim do ranking (idempotente: se já está, não muda nada). A entrada no ranking
 * vai para o histórico (feed) do usuário.
 */
export async function addToRanking(userId: string, tmdbId: number, ctx: { locale: Locale, ip: string }): Promise<void> {
  await requireMovie(tmdbId, ctx.locale, { ip: ctx.ip })
  const added = await withTransaction(async (tx) => {
    const ids = await lockedIds(tx, userId)
    if (ids.includes(tmdbId)) return false
    if (ids.length >= RANKING_MAX) throw badInput(MESSAGES.rankingFull)
    const now = new Date()
    await tx.insert(userRankings).values({ userId, movieId: tmdbId, position: ids.length + 1, createdAt: now, updatedAt: now })
    return true
  })
  if (added) await recordActivity({ userId, type: 'ranking', movieId: tmdbId })
}

/** Remove do ranking e fecha o buraco (idempotente). */
export async function removeFromRanking(userId: string, tmdbId: number): Promise<void> {
  await withTransaction(async (tx) => {
    const ids = await lockedIds(tx, userId)
    if (!ids.includes(tmdbId)) return
    await tx.delete(userRankings).where(and(eq(userRankings.userId, userId), eq(userRankings.movieId, tmdbId)))
    await writeOrder(tx, userId, ids.filter(id => id !== tmdbId), new Date())
  })
}

/**
 * Nova ordem completa. `movieIds` precisa ter exatamente os filmes do ranking (sem faltar,
 * sobrar ou repetir); senão BAD_USER_INPUT e nada muda.
 */
export async function reorderRanking(userId: string, movieIds: readonly number[]): Promise<void> {
  await withTransaction(async (tx) => {
    const current = await lockedIds(tx, userId)
    const same = movieIds.length === current.length
      && new Set(movieIds).size === movieIds.length
      && movieIds.every(id => current.includes(id))
    if (!same) throw badInput(MESSAGES.rankingMismatch)
    await writeOrder(tx, userId, movieIds, new Date())
  })
}
