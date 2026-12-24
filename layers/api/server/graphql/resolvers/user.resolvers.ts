import { fromGraphqlLocale, isSupportedLocale, toGraphqlLocale } from '../../lib/locale.ts'
import { enforceRateLimit } from '../../lib/ratelimit.ts'
import { recordActivity } from '../../services/activity.service.ts'
import { follow, listFollowingPage, searchFollowing, unfollow } from '../../services/friendship.service.ts'
import { findUserByUsername, searchUsers, updateUserLocale } from '../../services/user.service.ts'
import { requireViewer } from '../context.ts'
import type { GraphQLContext } from '../context.ts'
import { badInput, MESSAGES, notFound, unauthenticated } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { z } from 'zod'
import { pageSchema, parseInput, usernameSchema, uuidSchema } from '../validation.ts'

const userSearchSchema = z
  .string()
  .transform(v => v.trim().replace(/\s+/g, ' '))
  .refine(v => v.replace(/^@/, '').length >= 2 && v.length <= 60, MESSAGES.invalidUserSearch)

const friendSearchSchema = z
  .string()
  .transform(v => v.trim().replace(/\s+/g, ' '))
  .refine(v => v.replace(/^@/, '').length >= 1 && v.length <= 60, MESSAGES.invalidFriendSearch)

async function requireUser(ctx: GraphQLContext, id: string) {
  const user = await ctx.loaders.userById.load(id)
  if (!user) throw notFound(MESSAGES.userNotFound)
  return user
}

const iso = (d: Date) => d.toISOString()

export const userResolvers: Resolvers = {
  Query: {
    async me(_parent, _args, ctx) {
      const viewer = requireViewer(ctx)
      const user = await ctx.loaders.userById.load(viewer.id)
      if (!user) throw unauthenticated()
      return user
    },
    async searchUsers(_parent, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('searchUsersUser', viewer.id)
      const term = parseInput(userSearchSchema, args.query)
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await searchUsers(term, viewer.id, page)
      for (const u of r.items) ctx.loaders.userById.prime(u.id, u)
      return { total: r.total, items: r.items, has_more: r.hasMore }
    },
    async searchMyFriends(_parent, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('searchUsersUser', viewer.id)
      const term = parseInput(friendSearchSchema, args.query)
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await searchFollowing(viewer.id, term, page)
      for (const u of r.items) ctx.loaders.userById.prime(u.id, u)
      return { total: r.total, items: r.items, has_more: r.hasMore }
    },
    async followingByUser(_parent, args, ctx) {
      const page = parseInput(pageSchema, { offset: args.offset, limit: args.limit })
      const r = await listFollowingPage(parseInput(uuidSchema, args.user_id), page)
      for (const u of r.items) ctx.loaders.userById.prime(u.id, u)
      return { total: r.total, items: r.items, has_more: r.hasMore }
    },
    async userByUsername(_parent, args, ctx) {
      const user = await findUserByUsername(parseInput(usernameSchema, args.username))
      if (user) ctx.loaders.userById.prime(user.id, user)
      return user
    },
  },

  Mutation: {
    async updateMyLocale(_parent, { locale }, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const user = await updateUserLocale(viewer.id, fromGraphqlLocale(locale))
      if (!user) throw unauthenticated()
      ctx.loaders.userById.clear(user.id).prime(user.id, user)
      return user
    },
    async followUser(_parent, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const targetId = parseInput(uuidSchema, args.user_id)
      if (targetId === viewer.id) throw badInput(MESSAGES.cannotFollowSelf)
      const target = await requireUser(ctx, targetId)
      if (await follow(viewer.id, target.id)) {
        await recordActivity({ userId: viewer.id, type: 'follow', targetUserId: target.id })
      }
      ctx.loaders.followedByViewer.clear(target.id).prime(target.id, true)
      ctx.loaders.followerCountByUser.clear(target.id)
      return target
    },
    async unfollowUser(_parent, args, ctx) {
      const viewer = requireViewer(ctx)
      await enforceRateLimit('writeUser', viewer.id)
      const target = await requireUser(ctx, parseInput(uuidSchema, args.user_id))
      await unfollow(viewer.id, target.id)
      ctx.loaders.followedByViewer.clear(target.id).prime(target.id, false)
      ctx.loaders.followerCountByUser.clear(target.id)
      return target
    },
  },

  User: {
    id: u => u.id,
    name: u => u.name,
    username: u => u.username,
    // email e locale: só para o próprio usuário.
    email: (u, _args, ctx) => (ctx.viewer?.id === u.id ? u.email : null),
    locale: (u, _args, ctx) => (ctx.viewer?.id === u.id && isSupportedLocale(u.locale) ? toGraphqlLocale(u.locale) : null),
    created_at: u => iso(u.createdAt),
    updated_at: u => iso(u.updatedAt),
    following_count: (u, _args, ctx) => ctx.loaders.followingCountByUser.load(u.id),
    followers_count: (u, _args, ctx) => ctx.loaders.followerCountByUser.load(u.id),
    followed_by_viewer: (u, _args, ctx) => (ctx.viewer && ctx.viewer.id !== u.id ? ctx.loaders.followedByViewer.load(u.id) : false),
    // Relações: só para o próprio usuário (seção 9.2); para os demais, listas vazias.
    friends: (u, _args, ctx) => (ctx.viewer?.id === u.id ? ctx.loaders.friendsByUser.load(u.id) : []),
    friendRequestsSent: (u, _args, ctx) => (ctx.viewer?.id === u.id ? ctx.loaders.pendingSentByUser.load(u.id) : []),
    friendRequestsReceived: (u, _args, ctx) => (ctx.viewer?.id === u.id ? ctx.loaders.pendingReceivedByUser.load(u.id) : []),
    recommendations: (u, _args, ctx) => (ctx.viewer?.id === u.id ? ctx.loaders.recommendationsByUser.load(u.id) : []),
  },
}
