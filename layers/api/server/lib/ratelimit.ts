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

const FIXED_WINDOW_LIMITS = new Set<LimitName>(['searchUsersUser'])
/** Limites públicos de proteção ao TMDB: rodam em memória para não gerar comandos no Upstash com bots. */
const MEMORY_LIMITS = new Set<LimitName>(['tmdbSearchIp', 'tmdbFetchIp'])
const MEMORY_MAX_ENTRIES = 5_000

const UNIT_MS: Record<'s' | 'm' | 'h', number> = { s: 1_000, m: 60_000, h: 3_600_000 }

function parseWindowMs(window: Window): number {
  const [amount, unit] = window.split(' ') as [string, 's' | 'm' | 'h']
  return Number(amount) * UNIT_MS[unit]
}

export interface MemoryLimiter {
  allow: (key: string) => boolean
  size: () => number
  reset: () => void
}

/** Janela fixa em memória com teto máximo de entradas (descarta a mais antiga para evitar vazamento). */
export function createMemoryLimiter(opts: { tokens: number, windowMs: number, max?: number, now?: () => number }): MemoryLimiter {
  const max = opts.max ?? MEMORY_MAX_ENTRIES
  const now = opts.now ?? (() => Date.now())
  const entries = new Map<string, { count: number, resetAt: number }>()

  return {
    allow(key) {
      const current = now()
      const entry = entries.get(key)
      if (!entry || current >= entry.resetAt) {
        if (entry) entries.delete(key)
        entries.set(key, { count: 1, resetAt: current + opts.windowMs })
        while (entries.size > max) entries.delete(entries.keys().next().value as string)
        return true
      }
      if (entry.count >= opts.tokens) return false
      entry.count += 1
      return true
    },
    size: () => entries.size,
    reset: () => entries.clear(),
  }
}

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/
const HEXTET_RE = /^[0-9a-f]{1,4}$/
const HASH_PREFIX_RE = /^[0-9a-f]{64}:/i

function normalizeIpv6(ip: string): string {
  if (!ip.includes(':')) return ip
  const lower = ip.toLowerCase().split('%')[0]!
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7)
    if (IPV4_RE.test(mapped)) return mapped
  }
  const halves = lower.split('::')
  if (halves.length > 2) return ip
  let parts: string[]
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(':') : []
    const right = halves[1] ? halves[1].split(':') : []
    const missing = 8 - left.length - right.length
    if (missing < 0) return ip
    parts = [...left, ...Array.from({ length: missing }, () => '0'), ...right]
  }
  else {
    parts = lower.split(':')
    if (parts.length !== 8) return ip
  }
  if (!parts.every(p => HEXTET_RE.test(p))) return ip
  return `${parts.slice(0, 4).map(p => Number.parseInt(p, 16).toString(16)).join(':')}::/64`
}

/** Agrupa IPv6 por prefixo /64 (inclusive em chaves compostas `sha256:ip`) para conter rotação de endereços. */
export function normalizeRateLimitKey(identifier: string): string {
  if (!identifier.includes(':')) return identifier
  if (HASH_PREFIX_RE.test(identifier)) {
    return `${identifier.slice(0, 65)}${normalizeIpv6(identifier.slice(65))}`
  }
  return normalizeIpv6(identifier)
}

const limiters = new Map<string, Ratelimit>()
const memoryLimiters = new Map<LimitName, MemoryLimiter>()

/** Limpa os limiters em memória (usado em testes). */
export function resetRateLimiters(): void {
  limiters.clear()
  memoryLimiters.clear()
}

function memoryLimiter(name: LimitName): MemoryLimiter {
  let rl = memoryLimiters.get(name)
  if (!rl) {
    const { tokens, window } = LIMITS[name]
    rl = createMemoryLimiter({ tokens, windowMs: parseWindowMs(window) })
    memoryLimiters.set(name, rl)
  }
  return rl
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
  const key = normalizeRateLimitKey(identifier)
  if (MEMORY_LIMITS.has(name)) {
    if (!memoryLimiter(name).allow(key)) throw rateLimited()
    return
  }
  const { success } = await limiter(name).limit(key)
  if (!success) throw rateLimited()
}

/** Identificador opaco (SHA-256) para não guardar e-mails em texto no Redis. */
export async function hashIdentifier(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}
