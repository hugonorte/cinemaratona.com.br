import { listActivities } from '../../services/activity.service.ts'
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
  Activity: {
    id: a => a.id,
    // 'to_watch' → TO_WATCH etc.
    type: a => a.type.toUpperCase() as ActivityType,
    created_at: a => a.createdAt.toISOString(),
    rating: a => a.rating,
    movie: (a, _args, ctx) => (a.movieId == null ? null : ctx.loaders.movieByKey.load({ tmdbId: a.movieId, locale: ctx.locale })),
    target_user: (a, _args, ctx) => (a.targetUserId == null ? null : ctx.loaders.userById.load(a.targetUserId)),
  },
}
