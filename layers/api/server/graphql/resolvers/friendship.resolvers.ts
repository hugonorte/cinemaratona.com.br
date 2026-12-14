import { notFound, MESSAGES } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import type { GraphQLContext } from '../context.ts'

const iso = (d: Date) => d.toISOString()

async function loadUser(ctx: GraphQLContext, id: string) {
  const user = await ctx.loaders.userById.load(id)
  if (!user) throw notFound(MESSAGES.userNotFound)
  return user
}

export const friendshipResolvers: Resolvers = {
  Friendship: {
    id: f => f.id,
    user_id: f => f.userId,
    friend_id: f => f.friendId,
    status: f => f.status,
    created_at: f => iso(f.createdAt),
    updated_at: f => iso(f.updatedAt),
    user: (f, _a, ctx) => loadUser(ctx, f.userId),
    friend: (f, _a, ctx) => loadUser(ctx, f.friendId),
  },
  FriendRecommendation: {
    id: r => r.id,
    user_id: r => r.userId,
    recommended_user_id: r => r.recommendedUserId,
    reason: r => r.reason,
    score: r => r.score,
    created_at: r => iso(r.createdAt),
    updated_at: r => iso(r.updatedAt),
    user: (r, _a, ctx) => loadUser(ctx, r.userId),
    recommendedUser: (r, _a, ctx) => loadUser(ctx, r.recommendedUserId),
  },
}
