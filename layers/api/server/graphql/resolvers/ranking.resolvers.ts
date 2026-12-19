import { z } from 'zod'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { addToRanking, listRanking, removeFromRanking, reorderRanking } from '../../services/ranking.service.ts'
import { requireViewer } from '../context.ts'
import { MESSAGES } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { parseInput, tmdbIdSchema, uuidSchema } from '../validation.ts'

const movieIdsSchema = z.array(tmdbIdSchema).max(100, MESSAGES.rankingMismatch)

export const rankingResolvers: Resolvers = {
  Query: {
    movieRankingByUser: async (_p, args) => listRanking(parseInput(uuidSchema, args.user_id)),
  },

  Mutation: {
    async addMovieToRanking(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      await addToRanking(viewer.id, parseInput(tmdbIdSchema, input.movie_id_from_api), ctx)
      return listRanking(viewer.id)
    },
    async removeMovieFromRanking(_p, { input }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      await removeFromRanking(viewer.id, parseInput(tmdbIdSchema, input.movie_id_from_api))
      return listRanking(viewer.id)
    },
    async reorderMovieRanking(_p, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      await reorderRanking(viewer.id, parseInput(movieIdsSchema, args.movie_ids))
      return listRanking(viewer.id)
    },
  },

  RankedMovie: {
    position: r => r.position,
    rating: r => r.rating,
    movie: (r, _a, ctx) => ctx.loaders.movieByKey.load({ tmdbId: r.movieId, locale: ctx.locale }),
  },
}
