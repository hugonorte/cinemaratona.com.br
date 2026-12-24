import type { UserRow } from '../db/schema.ts'
import { MESSAGES, unauthenticated } from '../graphql/errors.ts'
import { getEnv } from '../lib/env.ts'
import { uuidv7 } from '../lib/ids.ts'
import type { JwtConfig } from '../lib/jwt.ts'
import { parseKeyList, signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '../lib/jwt.ts'
import { hashPassword, needsRehash, verifyPassword } from '../lib/password.ts'
import { enforceRateLimit, hashIdentifier } from '../lib/ratelimit.ts'
import { getRedis, rkey } from '../lib/redis.ts'
import { findUserByEmail, findUserById, normalizeEmail, updatePasswordHash } from './user.service.ts'

export interface TokenPair {
  accessToken: string
  refreshToken: string
  accessExpiresIn: number
  refreshExpiresIn: number
}

export interface RotationResult {
  userId: string
  pair: TokenPair
}

/** Janela de tolerância para rotações concorrentes do mesmo refresh (seção 7.5). */
export const GRACE_SECONDS = 10

let cachedConfig: { source: string, config: JwtConfig } | null = null

export function jwtConfig(): JwtConfig {
  const env = getEnv()
  const source = [env.JWT_ACCESS_SECRETS, env.JWT_REFRESH_SECRETS, env.JWT_ISSUER, env.JWT_AUDIENCE, env.JWT_ACCESS_TTL_SECONDS, env.JWT_REFRESH_TTL_SECONDS].join('|')
  if (cachedConfig?.source !== source) {
    cachedConfig = {
      source,
      config: {
        accessKeys: parseKeyList(env.JWT_ACCESS_SECRETS),
        refreshKeys: parseKeyList(env.JWT_REFRESH_SECRETS),
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
        refreshTtlSeconds: env.JWT_REFRESH_TTL_SECONDS,
      },
    }
  }
  return cachedConfig.config
}

const keys = {
  refresh: (jti: string) => rkey('auth', 'rt', jti),
  revoked: (fam: string) => rkey('auth', 'fam', fam, 'revoked'),
  grace: (jti: string) => rkey('auth', 'rt-grace', jti),
  passwordChanged: (userId: string) => rkey('auth', 'pwd-changed', userId),
}

interface RefreshEntry { userId: string, fam: string }

async function signPair(userId: string, fam: string): Promise<{ pair: TokenPair, refreshJti: string }> {
  const cfg = jwtConfig()
  const [access, refresh] = await Promise.all([signAccessToken(cfg, userId), signRefreshToken(cfg, userId, fam)])
  return {
    refreshJti: refresh.jti,
    pair: {
      accessToken: access.token,
      refreshToken: refresh.token,
      accessExpiresIn: access.expiresIn,
      refreshExpiresIn: refresh.expiresIn,
    },
  }
}

/** Abre uma sessão nova (família nova, salvo quando informada) e registra o refresh no Redis. */
export async function issueSession(userId: string, fam: string = uuidv7()): Promise<TokenPair> {
  const { pair, refreshJti } = await signPair(userId, fam)
  await getRedis().set<RefreshEntry>(keys.refresh(refreshJti), { userId, fam }, { ex: pair.refreshExpiresIn })
  return pair
}

/** Valida um access token. Retorna o ID do usuário ou null. */
export async function authenticateAccessToken(token: string): Promise<string | null> {
  try {
    return (await verifyAccessToken(jwtConfig(), token)).sub
  }
  catch {
    return null
  }
}

const invalidRefresh = () => unauthenticated(MESSAGES.invalidRefresh)
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Rotação do refresh token com lista de permissão, detecção de reuso e tolerância de
 * concorrência (seção 7.5).
 */
export async function rotateRefresh(refreshToken: string): Promise<RotationResult> {
  const cfg = jwtConfig()
  let claims
  try {
    claims = await verifyRefreshToken(cfg, refreshToken)
  }
  catch {
    throw invalidRefresh()
  }
  const redis = getRedis()

  // 2 e 3: família revogada? Senha trocada após a emissão do refresh? Rotação recém-feita?
  const [revoked, grace, pwdChangedAt] = await Promise.all([
    redis.exists(keys.revoked(claims.fam)),
    redis.get<RotationResult>(keys.grace(claims.jti)),
    redis.get<number>(keys.passwordChanged(claims.sub)),
  ])
  if (revoked) throw invalidRefresh()
  if (pwdChangedAt && claims.iat && claims.iat < pwdChangedAt) throw invalidRefresh()
  if (grace) return grace

  // 5 (antecipado): o usuário ainda existe? Feito antes do consumo para encurtar a janela
  // entre o GETDEL e a gravação da tolerância.
  const user = await findUserById(claims.sub)
  if (!user) throw invalidRefresh()
  const { pair, refreshJti } = await signPair(user.id, claims.fam)

  // 4: consome atomicamente a entrada da lista de permissão.
  const consumed = await redis.getdel<RefreshEntry>(keys.refresh(claims.jti))
  if (!consumed || consumed.fam !== claims.fam || consumed.userId !== claims.sub) {
    // Outro pedido pode ter consumido o token há instantes e ainda estar gravando a tolerância.
    for (let i = 0; i < 10; i++) {
      await sleep(50)
      const late = await redis.get<RotationResult>(keys.grace(claims.jti))
      if (late) return late
    }
    // Reuso de um token já rotacionado: revoga a família inteira.
    await redis.set(keys.revoked(claims.fam), 1, { ex: cfg.refreshTtlSeconds })
    throw invalidRefresh()
  }

  // 6: novo par na mesma família + tolerância para pedidos paralelos.
  const result: RotationResult = { userId: user.id, pair }
  const pipe = redis.pipeline()
  pipe.set<RefreshEntry>(keys.refresh(refreshJti), { userId: user.id, fam: claims.fam }, { ex: pair.refreshExpiresIn })
  pipe.set<RotationResult>(keys.grace(claims.jti), result, { ex: GRACE_SECONDS })
  await pipe.exec()
  return result
}

/** Invalida todos os refresh tokens emitidos antes da troca/redefinição de senha. */
export async function invalidateUserSessions(userId: string): Promise<void> {
  const cfg = jwtConfig()
  const nowSec = Math.floor(Date.now() / 1000)
  await getRedis().set(keys.passwordChanged(userId), nowSec, { ex: cfg.refreshTtlSeconds })
}

/** Logout: revoga a família do refresh (se válido) e apaga o jti. Nunca lança. */
export async function revokeSession(refreshToken: string | undefined | null): Promise<void> {
  if (!refreshToken) return
  try {
    const cfg = jwtConfig()
    const claims = await verifyRefreshToken(cfg, refreshToken)
    const pipe = getRedis().pipeline()
    pipe.set(keys.revoked(claims.fam), 1, { ex: cfg.refreshTtlSeconds })
    pipe.del(keys.refresh(claims.jti))
    await pipe.exec()
  }
  catch {
    // Token inválido: não há o que revogar.
  }
}

// Hash usado só para igualar o tempo de resposta quando o e-mail não existe.
let dummyHash: Promise<string> | null = null

/** Valida credenciais (com rate limit por IP, por par (e-mail, IP) e teto global por e-mail) e abre uma sessão nova. */
export async function login(input: { email: string, password: string, ip: string }): Promise<{ user: UserRow, pair: TokenPair }> {
  const email = normalizeEmail(input.email)
  const emailHash = await hashIdentifier(email)
  await enforceRateLimit('loginIp', input.ip)
  await enforceRateLimit('loginEmailIp', `${emailHash}:${input.ip}`)
  await enforceRateLimit('loginEmail', emailHash)

  const user = await findUserByEmail(email)
  if (!user || !user.passwordHash) {
    dummyHash ??= hashPassword('dummy-password-for-timing', getEnv().BCRYPT_COST)
    await verifyPassword(input.password, await dummyHash)
    throw unauthenticated(MESSAGES.invalidCredentials)
  }
  if (!(await verifyPassword(input.password, user.passwordHash))) {
    throw unauthenticated(MESSAGES.invalidCredentials)
  }

  // Rehash transparente (ex.: hashes $2y$ do Laravel ou custo antigo).
  const cost = getEnv().BCRYPT_COST
  if (needsRehash(user.passwordHash, cost)) {
    const passwordHash = await hashPassword(input.password, cost)
    await updatePasswordHash(user.id, passwordHash)
    user.passwordHash = passwordHash
  }

  return { user, pair: await issueSession(user.id) }
}
