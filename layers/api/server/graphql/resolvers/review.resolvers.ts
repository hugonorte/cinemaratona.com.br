import { z } from 'zod'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { countVisibleReviews, findReview, likeReview, listReviewsPage, unlikeReview, upsertReview } from '../../services/review.service.ts'
import { requireViewer } from '../context.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { pageSchema, parseInput, ratingSchema, tmdbIdSchema, uuidSchema } from '../validation.ts'

const reviewInputSchema = z.object({
  movie_id_from_api: tmdbIdSchema,
  rating: ratingSchema,
  review: z
    .string()
    .nullish()
    .transform(v => (v ?? '').trim())
    .refine(v => v.length <= 5000, 'A avaliação deve ter no máximo 5.000 caracteres.')
    .transform(v => (v === '' ? null : v)),
})

export const reviewResolvers: Resolvers = {
  Query: {
    async TotalEvaluatedMoviesByUser(_p, args, ctx) {
      const userId = parseInput(uuidSchema, args.user_id)
      return { total: await countVisibleReviews(userId, ctx.viewer?.id ?? null), user_id: userId }
    },
    async reviewsByUser(_p, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await listReviewsPage(parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, page)
      return { total: r.total, items: r.items, has_more: r.hasMore }
    },
    async ratedMoviesByUser(_p, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await listReviewsPage(parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, page, { withTextOnly: false })
      return { total: r.total, items: r.items, has_more: r.hasMore }
    },
    async myReview(_p, args, ctx) {
      if (!ctx.viewer) return null
      return findReview(ctx.viewer.id, parseInput(tmdbIdSchema, args.movie_id))
    },
  },
  Mutation: {
    async likeReview(_p, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const review = await likeReview(parseInput(uuidSchema, args.review_id), viewer.id)
      ctx.loaders.likeCountByReview.clear(review.id)
      ctx.loaders.likedByViewer.clear(review.id)
      return review
    },
    async unlikeReview(_p, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const review = await unlikeReview(parseInput(uuidSchema, args.review_id), viewer.id)
      ctx.loaders.likeCountByReview.clear(review.id)
      ctx.loaders.likedByViewer.clear(review.id)
      return review
    },
    async createReview(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const data = parseInput(reviewInputSchema, input)
      return upsertReview(
        { userId: viewer.id, tmdbId: data.movie_id_from_api, rating: data.rating, review: data.review },
        ctx,
      )
    },
  },
  Review: {
    id: r => r.id,
    movie_id: r => String(r.movieId),
    review: r => r.review,
    rating: r => r.rating,
    user_id: r => r.userId,
    created_at: r => r.createdAt.toISOString(),
    updated_at: r => r.updatedAt.toISOString(),
    movie: (r, _a, ctx) => ctx.loaders.movieByKey.load({ tmdbId: r.movieId, locale: ctx.locale }),
    likes_count: (r, _a, ctx) => ctx.loaders.likeCountByReview.load(r.id),
    liked_by_viewer: (r, _a, ctx) => ctx.loaders.likedByViewer.load(r.id),
  },
}
