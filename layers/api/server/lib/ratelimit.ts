import { Ratelimit } from '@upstash/ratelimit'
import { rateLimited } from '../graphql/errors.ts'
import { getEnv } from './env.ts'
import { getRedis, rkey } from './redis.ts'

type Window = `${number} ${'s' | 'm' | 'h'}`

/** Limites da seção 7.9 (janela deslizante). */
export const LIMITS = {
  /** Limite rígido por par (e-mail, IP): evita Account Lockout DoS em outro IP. */
  loginEmailIp: { tokens: 5, window: '15 m' },
  /** Teto global por e-mail contra ataques distribuídos em múltiplos IPs. */
  loginEmail: { tokens: 25, window: '15 m' },
  loginIp: { tokens: 20, window: '15 m' },
  oauthIp: { tokens: 20, window: '15 m' },
  createUserIp: { tokens: 5, window: '1 h' },
  /** Verificação de disponibilidade de username no cadastro (anti-enumeração). */
  checkUsernameIp: { tokens: 15, window: '1 m' },
  /** Recuperação de senha: 3 camadas contra email bombing e enumeração. */
  passwordResetIp: { tokens: 10, window: '15 m' },
  passwordResetEmailIp: { tokens: 3, window: '15 m' },
  passwordResetEmail: { tokens: 5, window: '1 h' },
  passwordResetConfirmIp: { tokens: 10, window: '15 m' },
  refreshIp: { tokens: 30, window: '5 m' },
  tmdbFetchIp: { tokens: 60, window: '10 m' },
  /** Busca de filmes (campo de busca com espera entre teclas no frontend). */
  tmdbSearchIp: { tokens: 120, window: '10 m' },
  /** Mutations autenticadas de escrita (por viewer.id). */
  writeUser: { tokens: 60, window: '1 m' },
  /** Busca de usuários por texto (por viewer.id). */
  searchUsersUser: { tokens: 30, window: '1 m' },
} as const satisfies Record<string, { tokens: number, window: Window }>

export type LimitName = keyof typeof LIMITS

const FIXED_WINDOW_LIMITS = new Set<LimitName>(['tmdbSearchIp', 'tmdbFetchIp', 'searchUsersUser'])

const limiters = new Map<string, Ratelimit>()

/** Limpa os limiters em memória (usado em testes). */
export function resetRateLimiters(): void {
  limiters.clear()
}

function limiter(name: LimitName): Ratelimit {
  const cacheKey = `${getEnv().REDIS_PREFIX}|${name}`
  let rl = limiters.get(cacheKey)
  if (!rl) {
    const { tokens, window } = LIMITS[name]
    rl = new Ratelimit({
      redis: getRedis(),
      limiter: FIXED_WINDOW_LIMITS.has(name)
        ? Ratelimit.fixedWindow(tokens, window)
        : Ratelimit.slidingWindow(tokens, window),
      prefix: rkey('rl', name),
      ephemeralCache: new Map(),
      analytics: false,
    })
    limiters.set(cacheKey, rl)
  }
  return rl
}

/** Consome uma unidade do limite; lança RATE_LIMITED (HTTP 429) se excedido. */
export async function enforceRateLimit(name: LimitName, identifier: string): Promise<void> {
  const { success } = await limiter(name).limit(identifier)
  if (!success) throw rateLimited()
}

/** Identificador opaco (SHA-256) para não guardar e-mails em texto no Redis. */
export async function hashIdentifier(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}
