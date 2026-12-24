import { badInput, MESSAGES } from '../graphql/errors.ts'
import { buildPasswordResetEmail, getEmailProvider } from '../lib/email.ts'
import type { EmailMessage } from '../lib/email.ts'
import { getEnv } from '../lib/env.ts'
import { DEFAULT_LOCALE, isSupportedLocale } from '../lib/locale.ts'
import type { Locale } from '../lib/locale.ts'
import { getLogger } from '../lib/log.ts'
import { assertPasswordPolicy, hashPassword, PasswordPolicyError } from '../lib/password.ts'
import { enforceRateLimit, hashIdentifier } from '../lib/ratelimit.ts'
import type { LimitName } from '../lib/ratelimit.ts'
import { getRedis, rkey } from '../lib/redis.ts'
import { invalidateUserSessions } from './auth.service.ts'
import { findUserByEmail, findUserById, normalizeEmail, updatePasswordHash } from './user.service.ts'

/** Validade do link de redefinição de senha (30 minutos). */
export const PASSWORD_RESET_TTL_SECONDS = 1800
const PASSWORD_RESET_TOKEN_BYTES = 32

interface ResetRedis {
  set(key: string, value: unknown, opts?: { ex?: number }): Promise<unknown>
  getdel<T>(key: string): Promise<T | null>
}

interface ResetEntry {
  userId: string
}

const defaultResetKey = (tokenHash: string) => rkey('auth', 'pwd-reset', tokenHash)

/** Gera token criptográfico aleatório de 256 bits em base64url. */
export function generateResetToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(PASSWORD_RESET_TOKEN_BYTES))
  return Buffer.from(bytes).toString('base64url')
}

/** Nunca salvamos o token puro no Redis: armazenamos apenas o SHA-256 hex. */
export function hashResetToken(token: string): Promise<string> {
  return hashIdentifier(token)
}

function buildResetUrl(appOrigin: string, locale: Locale, token: string): string {
  const origin = appOrigin.replace(/\/+$/, '')
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`
  return `${origin}${prefix}/redefinir-senha?token=${encodeURIComponent(token)}`
}

export interface RequestPasswordResetDeps {
  enforceRateLimit: (name: LimitName, identifier: string) => Promise<void>
  findUserByEmail: (email: string) => Promise<{ id: string, name: string, email: string, locale: string } | null>
  redis: ResetRedis
  resetKey?: (tokenHash: string) => string
  sendEmail: (message: EmailMessage) => Promise<void>
  appOrigin: string
}

/**
 * Solicita redefinição de senha.
 * Sempre retorna `true` (anti-enumeração de e-mails), mesmo se a conta não existir.
 */
export async function requestPasswordReset(
  input: { email: string, ip: string, locale: Locale },
  deps?: RequestPasswordResetDeps,
): Promise<boolean> {
  const email = normalizeEmail(input.email)
  const emailHash = await hashIdentifier(email)
  const enforce = deps?.enforceRateLimit ?? enforceRateLimit

  await enforce('passwordResetIp', input.ip)
  await enforce('passwordResetEmailIp', `${emailHash}:${input.ip}`)
  await enforce('passwordResetEmail', emailHash)

  const findByEmail = deps?.findUserByEmail ?? findUserByEmail
  const user = await findByEmail(email)
  if (!user) return true

  const token = generateResetToken()
  const tokenHash = await hashResetToken(token)
  const redis = deps?.redis ?? getRedis()
  const keyFn = deps?.resetKey ?? defaultResetKey
  await redis.set(keyFn(tokenHash), { userId: user.id } satisfies ResetEntry, { ex: PASSWORD_RESET_TTL_SECONDS })

  const locale: Locale = isSupportedLocale(user.locale) ? user.locale : input.locale
  const appOrigin = deps?.appOrigin ?? getEnv().APP_ORIGIN
  const resetUrl = buildResetUrl(appOrigin, locale, token)
  const mail = buildPasswordResetEmail({
    name: user.name,
    resetUrl,
    locale,
    ttlMinutes: Math.round(PASSWORD_RESET_TTL_SECONDS / 60),
  })

  if (deps?.sendEmail) {
    await deps.sendEmail({ to: user.email, ...mail })
    return true
  }

  const provider = getEmailProvider()
  if (!provider) {
    getLogger().warn('password_reset_email_provider_missing', { userId: user.id })
    return true
  }

  try {
    await provider.send({ to: user.email, ...mail })
  }
  catch (error) {
    // Não vazamos erro interno de SMTP/provedor nem diferenciamos resposta para o cliente.
    getLogger().error('password_reset_email_failed', {
      userId: user.id,
      error: error instanceof Error ? error.message : String(error),
    })
  }
  return true
}

export interface ResetPasswordDeps {
  enforceRateLimit: (name: LimitName, identifier: string) => Promise<void>
  redis: ResetRedis
  resetKey?: (tokenHash: string) => string
  findUserById: (id: string) => Promise<{ id: string } | null>
  hashPassword: (password: string) => Promise<string>
  updatePasswordHash: (id: string, hash: string) => Promise<void>
  invalidateSessions: (userId: string) => Promise<void>
}

/**
 * Redefine a senha consumindo o token atomicamente (`GETDEL`), aplicando a política de senha forte
 * e invalidando sessões antigas do usuário.
 */
export async function resetPassword(
  input: { token: string, password: string, passwordConfirmation: string, ip: string },
  deps?: ResetPasswordDeps,
): Promise<boolean> {
  const enforce = deps?.enforceRateLimit ?? enforceRateLimit
  await enforce('passwordResetConfirmIp', input.ip)

  if (input.password !== input.passwordConfirmation) {
    throw badInput(MESSAGES.passwordMismatch)
  }
  try {
    assertPasswordPolicy(input.password)
  }
  catch (error) {
    if (error instanceof PasswordPolicyError) throw badInput(error.message)
    throw error
  }

  const trimmedToken = input.token.trim()
  if (!trimmedToken) throw badInput(MESSAGES.invalidResetToken)

  const tokenHash = await hashResetToken(trimmedToken)
  const redis = deps?.redis ?? getRedis()
  const keyFn = deps?.resetKey ?? defaultResetKey
  const entry = await redis.getdel<ResetEntry>(keyFn(tokenHash))
  if (!entry?.userId) throw badInput(MESSAGES.invalidResetToken)

  const findById = deps?.findUserById ?? findUserById
  const user = await findById(entry.userId)
  if (!user) throw badInput(MESSAGES.invalidResetToken)

  const newHash = deps?.hashPassword
    ? await deps.hashPassword(input.password)
    : await hashPassword(input.password, getEnv().BCRYPT_COST)

  const saveHash = deps?.updatePasswordHash ?? updatePasswordHash
  await saveHash(user.id, newHash)

  const revokeAll = deps?.invalidateSessions ?? invalidateUserSessions
  await revokeAll(user.id)

  return true
}
