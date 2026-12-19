import { and, eq, like, or } from 'drizzle-orm'
import { getDb, mysqlErrorCode } from '../db/client.ts'
import { userOauthAccounts, users } from '../db/schema.ts'
import type { UserRow } from '../db/schema.ts'
import { getEnv } from '../lib/env.ts'
import {
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  generateOauthParameters,
  googleCallbackUrl,
  sanitizeRedirect,
  timingSafeEqualString,
  verifyGoogleIdToken,
} from '../lib/google-oauth.ts'
import type { GoogleIdentity } from '../lib/google-oauth.ts'
import { uuidv7 } from '../lib/ids.ts'
import type { Locale } from '../lib/locale.ts'
import { getRedis, rkey } from '../lib/redis.ts'
import { nextFreeUsername, slugifyUsername } from '../lib/username.ts'
import { issueSession } from './auth.service.ts'
import type { TokenPair } from './auth.service.ts'
import { findUserByEmail, normalizeEmail } from './user.service.ts'

export type GoogleOauthErrorCode =
  | 'oauth_not_configured'
  | 'oauth_cancelled'
  | 'oauth_invalid_state'
  | 'oauth_failed'
  | 'oauth_email_exists'

export class GoogleOauthError extends Error {
  readonly code: GoogleOauthErrorCode
  constructor(code: GoogleOauthErrorCode, message?: string) {
    super(message ?? code)
    this.code = code
  }
}

export const OAUTH_STATE_TTL_SECONDS = 600

interface StoredOauthState {
  codeVerifier: string
  nonce: string
  redirect: string
}

const stateKey = (state: string) => rkey('auth', 'oauth', 'google', state)

export function oauthStateCookieName(): string {
  return getEnv().NODE_ENV === 'production' ? '__Host-cr_oauth' : 'cr_oauth'
}

function requireGoogleConfig(): { clientId: string, clientSecret: string, redirectUri: string } {
  const env = getEnv()
  if (!env.ID_CLIENTE_OAUTH || !env.CHAVE_SECRETA_CLIENTE_OAUTH) {
    throw new GoogleOauthError('oauth_not_configured')
  }
  return {
    clientId: env.ID_CLIENTE_OAUTH,
    clientSecret: env.CHAVE_SECRETA_CLIENTE_OAUTH,
    redirectUri: googleCallbackUrl(env.APP_ORIGIN),
  }
}

export interface ResolveGoogleUserDeps {
  findUserByOauthAccount: (provider: string, providerAccountId: string) => Promise<UserRow | null>
  findUserByEmail: (email: string) => Promise<UserRow | null>
  linkOauthAccount: (userId: string, provider: string, providerAccountId: string) => Promise<void>
  createOauthUser: (input: {
    name: string
    email: string
    locale: Locale
    provider: string
    providerAccountId: string
  }) => Promise<UserRow>
}

/**
 * Resolve o usuário a partir da identidade verificada pelo Google:
 * 1) Já vinculado pelo `sub` → entra direto.
 * 2) E-mail já existe sem verificação → bloqueia (proteção contra Pre-Account Takeover).
 * 3) E-mail já existe e está verificado → vincula e entra.
 * 4) E-mail novo → cria conta sem senha e vincula em transação.
 */
export async function resolveGoogleUser(
  identity: GoogleIdentity,
  locale: Locale,
  deps: ResolveGoogleUserDeps = defaultDeps,
): Promise<UserRow> {
  const linked = await deps.findUserByOauthAccount('google', identity.sub)
  if (linked) return linked

  const existing = await deps.findUserByEmail(identity.email)
  if (existing) {
    if (!existing.emailVerifiedAt) {
      throw new GoogleOauthError('oauth_email_exists')
    }
    await deps.linkOauthAccount(existing.id, 'google', identity.sub)
    return existing
  }

  return deps.createOauthUser({
    name: identity.name,
    email: identity.email,
    locale,
    provider: 'google',
    providerAccountId: identity.sub,
  })
}

async function findUserByOauthAccountDb(provider: string, providerAccountId: string): Promise<UserRow | null> {
  const [row] = await getDb()
    .select({ user: users })
    .from(userOauthAccounts)
    .innerJoin(users, eq(userOauthAccounts.userId, users.id))
    .where(and(
      eq(userOauthAccounts.provider, provider),
      eq(userOauthAccounts.providerAccountId, providerAccountId),
    ))
    .limit(1)
  return row?.user ?? null
}

async function linkOauthAccountDb(userId: string, provider: string, providerAccountId: string): Promise<void> {
  const now = new Date()
  try {
    await getDb().insert(userOauthAccounts).values({
      id: uuidv7(),
      userId,
      provider,
      providerAccountId,
      createdAt: now,
      updatedAt: now,
    })
  }
  catch (error) {
    // Corrida benigna: o vínculo já foi gravado por outra requisição paralela.
    if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') return
    throw error
  }
}

const isUsernameConflict = (error: unknown) =>
  mysqlErrorCode(error) === 'ER_DUP_ENTRY' && String((error as Error).message).includes('users_username_unique')

async function createOauthUserDb(input: {
  name: string
  email: string
  locale: Locale
  provider: string
  providerAccountId: string
}): Promise<UserRow> {
  const db = getDb()
  const now = new Date()
  const name = input.name.trim()
  const base = slugifyUsername(name)
  const email = normalizeEmail(input.email)

  for (let attempt = 0; ; attempt++) {
    const takenRows = await db
      .select({ username: users.username })
      .from(users)
      .where(or(eq(users.username, base), like(users.username, `${base}-%`)))
    const taken = new Set(takenRows.map(r => r.username.toLowerCase()))

    const row: UserRow = {
      id: uuidv7(),
      name,
      username: nextFreeUsername(base, taken),
      email,
      emailVerifiedAt: now,
      passwordHash: null,
      locale: input.locale,
      createdAt: now,
      updatedAt: now,
    }

    try {
      await db.transaction(async (tx) => {
        await tx.insert(users).values(row)
        await tx.insert(userOauthAccounts).values({
          id: uuidv7(),
          userId: row.id,
          provider: input.provider,
          providerAccountId: input.providerAccountId,
          createdAt: now,
          updatedAt: now,
        })
      })
      return row
    }
    catch (error) {
      if (isUsernameConflict(error) && attempt < 5) continue
      if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') {
        throw new GoogleOauthError('oauth_email_exists')
      }
      throw error
    }
  }
}

const defaultDeps: ResolveGoogleUserDeps = {
  findUserByOauthAccount: findUserByOauthAccountDb,
  findUserByEmail,
  linkOauthAccount: linkOauthAccountDb,
  createOauthUser: createOauthUserDb,
}

/** Inicia o fluxo OAuth: persiste PKCE+nonce no Redis e devolve URL de autorização + state. */
export async function startGoogleOauth(redirectRaw: string | undefined): Promise<{
  authUrl: string
  state: string
  ttlSeconds: number
}> {
  const cfg = requireGoogleConfig()
  const params = await generateOauthParameters()
  const redirect = sanitizeRedirect(redirectRaw)

  await getRedis().set<StoredOauthState>(
    stateKey(params.state),
    { codeVerifier: params.codeVerifier, nonce: params.nonce, redirect },
    { ex: OAUTH_STATE_TTL_SECONDS },
  )

  return {
    authUrl: buildGoogleAuthUrl({
      clientId: cfg.clientId,
      redirectUri: cfg.redirectUri,
      state: params.state,
      nonce: params.nonce,
      codeChallenge: params.codeChallenge,
    }),
    state: params.state,
    ttlSeconds: OAUTH_STATE_TTL_SECONDS,
  }
}

/** Conclui o callback do Google: valida state/PKCE/id_token, resolve conta e emite sessão. */
export async function completeGoogleOauth(input: {
  code: string
  state: string
  cookieState: string | undefined
  locale: Locale
}): Promise<{ user: UserRow, pair: TokenPair, redirect: string }> {
  const cfg = requireGoogleConfig()

  if (!input.cookieState || !timingSafeEqualString(input.state, input.cookieState)) {
    throw new GoogleOauthError('oauth_invalid_state')
  }

  const stored = await getRedis().getdel<StoredOauthState>(stateKey(input.state))
  if (!stored) {
    throw new GoogleOauthError('oauth_invalid_state')
  }

  let identity: GoogleIdentity
  try {
    const { idToken } = await exchangeGoogleCode({
      code: input.code,
      codeVerifier: stored.codeVerifier,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      redirectUri: cfg.redirectUri,
    })
    identity = await verifyGoogleIdToken(idToken, {
      clientId: cfg.clientId,
      nonce: stored.nonce,
    })
  }
  catch (error) {
    const detail = error instanceof Error ? error.message : 'erro desconhecido'
    throw new GoogleOauthError('oauth_failed', detail)
  }

  const user = await resolveGoogleUser(identity, input.locale)
  const pair = await issueSession(user.id)
  return { user, pair, redirect: sanitizeRedirect(stored.redirect) }
}
