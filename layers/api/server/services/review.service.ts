import { and, count, desc, eq, inArray, isNotNull } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { reviewLikes, reviews, userActivities } from '../db/schema.ts'
import type { Visibility } from '../db/schema.ts'
import { badInput, MESSAGES, notFound } from '../graphql/errors.ts'
import type { Page } from '../graphql/validation.ts'
import { uuidv7 } from '../lib/ids.ts'
import type { Locale } from '../lib/locale.ts'
import { toPage } from '../lib/pagination.ts'
import type { PageResult } from '../lib/pagination.ts'
import { recordActivity } from './activity.service.ts'
import { requireMovie } from './movie.service.ts'
import { findUserById } from './user.service.ts'
import { visibilityCondition } from './visibility.service.ts'

export type ReviewRow = typeof reviews.$inferSelect

export async function findReview(userId: string, tmdbId: number): Promise<ReviewRow | null> {
  const [row] = await getDb()
    .select()
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.movieId, tmdbId)))
    .limit(1)
  return row ?? null
}

/**
 * Uma avaliação por usuário por filme: upsert que mantém o `id`. Garante o filme no MySQL
 * antes (seção 8.8). Não marca o filme como assistido. Nota ou texto novos entram no histórico
 * ("review" com texto, "rating" só com nota).
 */
export async function upsertReview(
  input: { userId: string, tmdbId: number, rating: number, review: string | null },
  ctx: { locale: Locale, ip: string },
): Promise<ReviewRow> {
  await requireMovie(input.tmdbId, ctx.locale, { ip: ctx.ip })
  const previous = await findReview(input.userId, input.tmdbId)
  const now = new Date()
  await getDb()
    .insert(reviews)
    .values({
      id: uuidv7(),
      userId: input.userId,
      movieId: input.tmdbId,
      rating: input.rating,
      review: input.review,
      visibility: 'public',
      createdAt: now,
      updatedAt: now,
    })
    .onDuplicateKeyUpdate({ set: { rating: input.rating, review: input.review, updatedAt: now } })
  const row = await findReview(input.userId, input.tmdbId)
  if (!row) throw new Error('Review não encontrada após gravação')
  if (!previous || previous.rating !== row.rating || previous.review !== row.review) {
    await recordActivity({
      userId: row.userId,
      type: row.review ? 'review' : 'rating',
      movieId: row.movieId,
      rating: row.rating,
      visibility: row.visibility as Visibility,
    })
  }
  return row
}

/** Número de reviews do usuário visíveis para quem pergunta. */
export async function countVisibleReviews(ownerId: string, viewerId: string | null): Promise<number> {
  if (!(await findUserById(ownerId))) throw notFound(MESSAGES.userNotFound)
  const [row] = await getDb()
    .select({ n: count() })
    .from(reviews)
    .where(and(eq(reviews.userId, ownerId), await visibilityCondition(reviews.visibility, ownerId, viewerId)))
  return Number(row?.n ?? 0)
}

/**
 * Página das avaliações do usuário (mais recente primeiro) e o total visível. Por padrão só as
 * reviews com texto; `withTextOnly: false` traz também as que só têm nota ("avaliados").
 */
export async function listReviewsPage(
  ownerId: string,
  viewerId: string | null,
  page: Page,
  opts: { withTextOnly?: boolean } = {},
): Promise<PageResult<ReviewRow> & { total: number }> {
  if (!(await findUserById(ownerId))) throw notFound(MESSAGES.userNotFound)
  const where = and(
    eq(reviews.userId, ownerId),
    opts.withTextOnly === false ? undefined : isNotNull(reviews.review),
    await visibilityCondition(reviews.visibility, ownerId, viewerId),
  )
  const [[totals], rows] = await Promise.all([
    getDb().select({ n: count() }).from(reviews).where(where),
    getDb().select().from(reviews).where(where)
      .orderBy(desc(reviews.updatedAt), desc(reviews.id))
      .limit(page.limit + 1)
      .offset(page.offset),
  ])
  return { total: Number(totals?.n ?? 0), ...toPage(rows, page.limit) }
}

// ─── Curtidas ────────────────────────────────────────────────────────────────

/** Review visível para quem pergunta (senão NOT_FOUND, sem revelar que existe). */
async function requireVisibleReview(reviewId: string, viewerId: string): Promise<ReviewRow> {
  const [row] = await getDb().select().from(reviews).where(eq(reviews.id, reviewId)).limit(1)
  if (!row) throw notFound(MESSAGES.reviewNotFound)
  const [visible] = await getDb()
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.id, reviewId), await visibilityCondition(reviews.visibility, row.userId, viewerId)))
    .limit(1)
  if (!visible) throw notFound(MESSAGES.reviewNotFound)
  return row
}

/**
 * Curte a review (idempotente). A primeira curtida desse usuário nessa review entra no feed
 * dos dois: de quem curtiu (review_like) e de quem escreveu (review_liked). Descurtir e curtir
 * de novo não repete os itens do feed. Não é possível curtir a própria review.
 */
export async function likeReview(reviewId: string, likerId: string): Promise<ReviewRow> {
  const review = await requireVisibleReview(reviewId, likerId)
  if (review.userId === likerId) throw badInput(MESSAGES.cannotLikeOwnReview)
  const [result] = await getDb().insert(reviewLikes).ignore().values({ reviewId, userId: likerId, createdAt: new Date() })
  if (result.affectedRows > 0) {
    const [already] = await getDb()
      .select({ id: userActivities.id })
      .from(userActivities)
      .where(and(
        eq(userActivities.userId, likerId),
        eq(userActivities.type, 'review_like'),
        eq(userActivities.targetUserId, review.userId),
        eq(userActivities.movieId, review.movieId),
      ))
      .limit(1)
    if (!already) {
      const visibility = review.visibility as Visibility
      await recordActivity({ userId: likerId, type: 'review_like', movieId: review.movieId, targetUserId: review.userId, visibility })
      await recordActivity({ userId: review.userId, type: 'review_liked', movieId: review.movieId, targetUserId: likerId, visibility })
    }
  }
  return review
}

/** Desfaz a curtida (idempotente). O feed não muda. */
export async function unlikeReview(reviewId: string, likerId: string): Promise<ReviewRow> {
  const review = await requireVisibleReview(reviewId, likerId)
  await getDb().delete(reviewLikes).where(and(eq(reviewLikes.reviewId, reviewId), eq(reviewLikes.userId, likerId)))
  return review
}

/** Total de curtidas de várias reviews (DataLoader). */
export async function likeCounts(reviewIds: readonly string[]): Promise<Map<string, number>> {
  const result = new Map<string, number>(reviewIds.map(id => [id, 0]))
  if (reviewIds.length === 0) return result
  const rows = await getDb()
    .select({ id: reviewLikes.reviewId, n: count() })
    .from(reviewLikes)
    .where(inArray(reviewLikes.reviewId, [...reviewIds]))
    .groupBy(reviewLikes.reviewId)
  for (const r of rows) result.set(r.id, Number(r.n))
  return result
}

/** Quais das reviews o usuário curtiu (DataLoader). */
export async function likedAmong(userId: string, reviewIds: readonly string[]): Promise<Set<string>> {
  if (reviewIds.length === 0) return new Set()
  const rows = await getDb()
    .select({ id: reviewLikes.reviewId })
    .from(reviewLikes)
    .where(and(eq(reviewLikes.userId, userId), inArray(reviewLikes.reviewId, [...reviewIds])))
  return new Set(rows.map(r => r.id))
}
