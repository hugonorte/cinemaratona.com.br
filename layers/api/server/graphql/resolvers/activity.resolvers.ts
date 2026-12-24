import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { likeRecommendation, listActivities, unlikeRecommendation } from '../../services/activity.service.ts'
import { requireViewer } from '../context.ts'
import type { ActivityType } from '../generated/resolvers-types.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { pageSchema, parseInput, uuidSchema } from '../validation.ts'

export const activityResolvers: Resolvers = {
  Query: {
    async userActivity(_p, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await listActivities(parseInput(uuidSchema, args.user_id), ctx.viewer?.id ?? null, page)
      return { items: r.items, has_more: r.hasMore }
    },
  },
  Mutation: {
    async likeRecommendation(_p, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      return likeRecommendation(parseInput(uuidSchema, args.activity_id), viewer.id)
    },
    async unlikeRecommendation(_p, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      return unlikeRecommendation(parseInput(uuidSchema, args.activity_id), viewer.id)
    },
  },
  Activity: {
    id: a => a.id,
    // 'to_watch' → TO_WATCH etc.
    type: a => a.type.toUpperCase() as ActivityType,
    created_at: a => a.createdAt.toISOString(),
    rating: a => a.rating,
    liked: a => Boolean(a.liked),
    movie: (a, _args, ctx) => (a.movieId == null ? null : ctx.loaders.movieByKey.load({ tmdbId: a.movieId, locale: ctx.locale })),
    target_user: (a, _args, ctx) => (a.targetUserId == null ? null : ctx.loaders.userById.load(a.targetUserId)),
  },
}
