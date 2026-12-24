import { z } from 'zod'
import { clearAuthCookies, readAuthCookies, setAuthCookies } from '../../lib/auth-cookies.ts'
import { fromGraphqlLocale } from '../../lib/locale.ts'
import { assertPasswordPolicy, PasswordPolicyError } from '../../lib/password.ts'
import { detectBotTrap } from '../../lib/bot-trap.ts'
import { getEnv } from '../../lib/env.ts'
import { getLogger } from '../../lib/log.ts'
import { enforceRateLimit, hashIdentifier } from '../../lib/ratelimit.ts'
import { verifyTurnstileToken } from '../../lib/turnstile.ts'
import { normalizeUsername, registerNameIssue, registerUsernameIssue } from '../../lib/username.ts'
import { login, revokeSession, rotateRefresh } from '../../services/auth.service.ts'
import { requestPasswordReset, resetPassword } from '../../services/password-reset.service.ts'
import { createUser, findUserByUsername } from '../../services/user.service.ts'
import { AppError, badInput, MESSAGES, unauthenticated } from '../errors.ts'
import type { Resolvers } from '../generated/resolvers-types.ts'
import { parseInput } from '../validation.ts'

const registerUsernameSchema = z
  .string()
  .transform(normalizeUsername)
  .superRefine((username, ctx) => {
    const issue = registerUsernameIssue(username)
    if (issue) ctx.addIssue({ code: 'custom', message: MESSAGES[issue] })
  })

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome.')
    .max(255, 'O nome deve ter no máximo 255 caracteres.')
    .superRefine((name, ctx) => {
      const issue = registerNameIssue(name)
      if (issue) ctx.addIssue({ code: 'custom', message: MESSAGES[issue] })
    }),
  username: registerUsernameSchema,
  email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.').max(255, 'E-mail longo demais.')),
  password: z.string(),
  password_confirmation: z.string().nullish(),
})

const requestPasswordResetSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.').max(255, 'E-mail longo demais.')),
  turnstile_token: z.string().nullish(),
})

const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, MESSAGES.invalidResetToken).max(256, MESSAGES.invalidResetToken),
  password: z.string(),
  password_confirmation: z.string(),
})

export const authResolvers: Resolvers = {
  Query: {
    async checkUsernameAvailability(_parent, { username }, ctx) {
      await enforceRateLimit('checkUsernameIp', ctx.ip)
      const normalized = parseInput(registerUsernameSchema, username)
      const existing = await findUserByUsername(normalized)
      return existing === null
    },
  },

  Mutation: {
    async createUser(_parent, { input }, ctx) {
      const data = parseInput(registerSchema, input)
      if (data.password_confirmation != null && data.password_confirmation !== data.password) {
        throw badInput(MESSAGES.passwordMismatch)
      }
      try {
        assertPasswordPolicy(data.password)
      }
      catch (error) {
        if (error instanceof PasswordPolicyError) throw badInput(error.message)
        throw error
      }
      await enforceRateLimit('createUserIp', ctx.ip)
      // Depois do rate limit, para que tentativas de bot também consumam a cota do IP.
      const trap = detectBotTrap(input)
      if (trap) {
        getLogger().warn('register_bot_trap', { reason: trap, ipHash: await hashIdentifier(ctx.ip) })
        throw badInput(MESSAGES.registerRejected)
      }
      const turnstileSecret = getEnv().TURNSTILE_SECRET_KEY
      if (turnstileSecret) {
        const verified = await verifyTurnstileToken({
          secret: turnstileSecret,
          token: input.turnstile_token ?? '',
          ip: ctx.ip,
        })
        if (!verified) {
          getLogger().warn('register_turnstile_failed', { ipHash: await hashIdentifier(ctx.ip) })
          throw badInput(MESSAGES.turnstileFailed)
        }
      }
      // Não faz login automático (comportamento atual).
      return createUser({
        name: data.name,
        username: data.username,
        email: data.email,
        password: data.password,
        locale: input.locale ? fromGraphqlLocale(input.locale) : ctx.locale,
      })
    },

    async login(_parent, { email, password }, ctx) {
      const { user, pair } = await login({ email, password, ip: ctx.ip })
      setAuthCookies(ctx.event, pair)
      ctx.viewer = { id: user.id }
      ctx.loaders.userById.prime(user.id, user)
      return { user }
    },

    async refreshToken(_parent, _args, ctx) {
      const token = readAuthCookies(ctx.event).refresh
      if (!token) throw unauthenticated(MESSAGES.refreshNotFound)
      await enforceRateLimit('refreshIp', ctx.ip)
      try {
        const { userId, pair } = await rotateRefresh(token)
        const user = await ctx.loaders.userById.load(userId)
        if (!user) throw unauthenticated(MESSAGES.invalidRefresh)
        setAuthCookies(ctx.event, pair)
        ctx.viewer = { id: userId }
        return { user }
      }
      catch (error) {
        if (error instanceof AppError && error.code === 'UNAUTHENTICATED') clearAuthCookies(ctx.event)
        throw error
      }
    },

    async logout(_parent, _args, ctx) {
      await revokeSession(readAuthCookies(ctx.event).refresh)
      clearAuthCookies(ctx.event)
      ctx.viewer = null
      return true
    },

    async requestPasswordReset(_parent, { input }, ctx) {
      const data = parseInput(requestPasswordResetSchema, input)
      const turnstileSecret = getEnv().TURNSTILE_SECRET_KEY
      if (turnstileSecret) {
        const verified = await verifyTurnstileToken({
          secret: turnstileSecret,
          token: data.turnstile_token ?? '',
          ip: ctx.ip,
        })
        if (!verified) {
          getLogger().warn('password_reset_turnstile_failed', { ipHash: await hashIdentifier(ctx.ip) })
          throw badInput(MESSAGES.turnstileFailed)
        }
      }
      return requestPasswordReset({ email: data.email, ip: ctx.ip, locale: ctx.locale })
    },

    async resetPassword(_parent, { input }, ctx) {
      const data = parseInput(resetPasswordSchema, input)
      return resetPassword({
        token: data.token,
        password: data.password,
        passwordConfirmation: data.password_confirmation,
        ip: ctx.ip,
      })
    },
  },
}
