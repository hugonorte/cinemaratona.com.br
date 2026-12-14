import type { Resolvers } from '../generated/resolvers-types.ts'
import { activityResolvers } from './activity.resolvers.ts'
import { discoveryResolvers } from './discovery.resolvers.ts'
import { rankingResolvers } from './ranking.resolvers.ts'
import { authResolvers } from './auth.resolvers.ts'
import { friendshipResolvers } from './friendship.resolvers.ts'
import { movieResolvers } from './movie.resolvers.ts'
import { reviewResolvers } from './review.resolvers.ts'
import { userResolvers } from './user.resolvers.ts'

/** Junta os mapas de resolvers por tipo (Query, Mutation, User...). */
function merge(...maps: Resolvers[]): Resolvers {
  const out: Record<string, Record<string, unknown>> = {}
  for (const map of maps) {
    for (const [type, fields] of Object.entries(map)) {
      out[type] = { ...out[type], ...(fields as Record<string, unknown>) }
    }
  }
  return out as Resolvers
}

export const resolvers: Resolvers = merge(authResolvers, userResolvers, movieResolvers, reviewResolvers, friendshipResolvers, activityResolvers, rankingResolvers, discoveryResolvers)
