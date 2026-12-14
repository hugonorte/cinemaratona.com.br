import { decodeProtectedHeader, jwtVerify, SignJWT } from 'jose'
import { uuidv7 } from './ids.ts'

export interface JwtKey {
  kid: string
  secret: Uint8Array
}

export interface JwtConfig {
  /** O primeiro item assina; todos são aceitos na verificação. */
  accessKeys: JwtKey[]
  refreshKeys: JwtKey[]
  issuer: string
  audience: string
  accessTtlSeconds: number
  refreshTtlSeconds: number
}

export type TokenType = 'access' | 'refresh'

export interface TokenClaims {
  sub: string
  jti: string
  typ: TokenType
  iss: string
  aud: string
  iat: number
  nbf: number
  exp: number
}

export interface RefreshClaims extends TokenClaims {
  fam: string
}

export interface SignedToken {
  token: string
  jti: string
  expiresIn: number
}

export class JwtError extends Error {
  constructor(message = 'Invalid token') {
    super(message)
    this.name = 'JwtError'
  }
}

const MIN_SECRET_BYTES = 32
const encoder = new TextEncoder()

/** Lê `kid:segredo,kid:segredo`. Cada segredo precisa de pelo menos 32 bytes. */
export function parseKeyList(value: string): JwtKey[] {
  const items = value.split(',').map(s => s.trim()).filter(Boolean)
  if (items.length === 0) throw new Error('Lista de chaves JWT vazia')
  return items.map((item) => {
    const sep = item.indexOf(':')
    if (sep <= 0) throw new Error('Chave JWT sem kid (formato kid:segredo)')
    const kid = item.slice(0, sep)
    const secret = encoder.encode(item.slice(sep + 1))
    if (secret.byteLength < MIN_SECRET_BYTES) {
      throw new Error(`Segredo JWT "${kid}" com menos de ${MIN_SECRET_BYTES} bytes`)
    }
    return { kid, secret }
  })
}

async function sign(
  keys: JwtKey[],
  cfg: JwtConfig,
  typ: TokenType,
  sub: string,
  ttl: number,
  extra: Record<string, string> = {},
): Promise<SignedToken> {
  const key = keys[0]
  if (!key) throw new Error('Nenhuma chave JWT configurada')
  const jti = uuidv7()
  const now = Math.floor(Date.now() / 1000)
  const token = await new SignJWT({ typ, ...extra })
    .setProtectedHeader({ alg: 'HS256', kid: key.kid, typ: 'JWT' })
    .setIssuer(cfg.issuer)
    .setAudience(cfg.audience)
    .setSubject(sub)
    .setJti(jti)
    .setIssuedAt(now)
    .setNotBefore(now)
    .setExpirationTime(now + ttl)
    .sign(key.secret)
  return { token, jti, expiresIn: ttl }
}

async function verify(keys: JwtKey[], cfg: JwtConfig, token: string, typ: TokenType): Promise<TokenClaims & Record<string, unknown>> {
  let kid: string | undefined
  try {
    const header = decodeProtectedHeader(token)
    if (header.alg !== 'HS256') throw new JwtError()
    kid = header.kid
  }
  catch {
    throw new JwtError()
  }
  // Com kid: só a chave correspondente. Sem kid: tenta todas.
  const candidates = kid ? keys.filter(k => k.kid === kid) : keys
  for (const key of candidates) {
    try {
      const { payload } = await jwtVerify(token, key.secret, {
        algorithms: ['HS256'],
        issuer: cfg.issuer,
        audience: cfg.audience,
        requiredClaims: ['sub', 'jti', 'iat', 'nbf', 'exp', 'typ'],
      })
      if (payload.typ !== typ) throw new JwtError('Wrong token type')
      return payload as unknown as TokenClaims & Record<string, unknown>
    }
    catch {
      // tenta a próxima chave
    }
  }
  throw new JwtError()
}

export function signAccessToken(cfg: JwtConfig, userId: string): Promise<SignedToken> {
  return sign(cfg.accessKeys, cfg, 'access', userId, cfg.accessTtlSeconds)
}

export function signRefreshToken(cfg: JwtConfig, userId: string, fam: string): Promise<SignedToken> {
  return sign(cfg.refreshKeys, cfg, 'refresh', userId, cfg.refreshTtlSeconds, { fam })
}

export async function verifyAccessToken(cfg: JwtConfig, token: string): Promise<TokenClaims> {
  return verify(cfg.accessKeys, cfg, token, 'access')
}

export async function verifyRefreshToken(cfg: JwtConfig, token: string): Promise<RefreshClaims> {
  const claims = await verify(cfg.refreshKeys, cfg, token, 'refresh')
  if (typeof claims.fam !== 'string' || !claims.fam) throw new JwtError()
  return claims as unknown as RefreshClaims
}
