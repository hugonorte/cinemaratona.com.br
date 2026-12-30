import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const limitFn = vi.fn()
  const instances: Array<Record<string, unknown>> = []
  const fixedWindow = vi.fn((tokens: number, window: string) => ({ kind: 'fixed', tokens, window }))
  const slidingWindow = vi.fn((tokens: number, window: string) => ({ kind: 'sliding', tokens, window }))

  class MockRatelimit {
    static fixedWindow = fixedWindow
    static slidingWindow = slidingWindow
    constructor(config: Record<string, unknown>) {
      instances.push(config)
    }

    limit = limitFn
  }

  return {
    limitFn,
    instances,
    fixedWindow,
    slidingWindow,
    MockRatelimit,
    redis: { _mock: true },
    prefix: 'cr:test:',
  }
})

vi.mock('@upstash/ratelimit', () => ({ Ratelimit: mocks.MockRatelimit }))
vi.mock('../../server/lib/redis.ts', () => ({
  getRedis: () => mocks.redis,
  rkey: (...parts: Array<string | number>) => `${mocks.prefix}${parts.join(':')}`,
}))
vi.mock('../../server/lib/env.ts', () => ({
  getEnv: () => ({ REDIS_PREFIX: mocks.prefix }),
}))

import {
  createMemoryLimiter,
  enforceRateLimit,
  LIMITS,
  normalizeRateLimitKey,
  resetRateLimiters,
} from '../../server/lib/ratelimit.ts'

describe('ratelimit (otimização de comandos no Upstash)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.instances.length = 0
    mocks.limitFn.mockResolvedValue({ success: true })
    resetRateLimiters()
  })

  it('habilita ephemeralCache em memória (Map) para limites no Upstash', async () => {
    await enforceRateLimit('searchUsersUser', 'user-1')
    expect(mocks.instances).toHaveLength(1)
    expect(mocks.instances[0]!.ephemeralCache).toBeInstanceOf(Map)
  })

  it.each(['tmdbSearchIp', 'tmdbFetchIp'] as const)(
    'usa rate limiter em memória para %s sem chamar o Upstash',
    async (name) => {
      await enforceRateLimit(name, '1.2.3.4')
      expect(mocks.instances).toHaveLength(0)
      expect(mocks.limitFn).not.toHaveBeenCalled()
    },
  )

  it('bloqueia em memória quando tmdbFetchIp excede o limite da janela', async () => {
    for (let i = 0; i < LIMITS.tmdbFetchIp.tokens; i++) {
      await enforceRateLimit('tmdbFetchIp', '1.2.3.4')
    }
    await expect(enforceRateLimit('tmdbFetchIp', '1.2.3.4')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    expect(mocks.instances).toHaveLength(0)
  })

  it('usa fixedWindow no Upstash para searchUsersUser', async () => {
    await enforceRateLimit('searchUsersUser', 'user-1')
    expect(mocks.fixedWindow).toHaveBeenCalledWith(LIMITS.searchUsersUser.tokens, LIMITS.searchUsersUser.window)
    expect(mocks.slidingWindow).not.toHaveBeenCalled()
  })

  it.each([
    'loginEmailIp',
    'loginEmail',
    'loginIp',
    'oauthIp',
    'createUserIp',
    'checkUsernameIp',
    'passwordResetIp',
    'passwordResetEmailIp',
    'passwordResetEmail',
    'passwordResetConfirmIp',
    'refreshIp',
    'writeUser',
  ] as const)(
    'mantém slidingWindow no limite sensível %s',
    async (name) => {
      await enforceRateLimit(name, '1.2.3.4')
      expect(mocks.slidingWindow).toHaveBeenCalledWith(LIMITS[name].tokens, LIMITS[name].window)
      expect(mocks.fixedWindow).not.toHaveBeenCalled()
    },
  )

  it('lança RATE_LIMITED quando o limite no Upstash é excedido', async () => {
    mocks.limitFn.mockResolvedValueOnce({ success: false })
    await expect(enforceRateLimit('loginIp', '1.2.3.4')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('normaliza IPv6 para prefixo /64 antes de enviar ao Upstash', async () => {
    await enforceRateLimit('loginIp', '2001:db8:abcd:0012::1')
    expect(mocks.limitFn).toHaveBeenCalledWith('2001:db8:abcd:12::/64')
  })
})

describe('createMemoryLimiter', () => {
  it('permite até o limite, bloqueia o excesso e libera após a janela expirar', () => {
    let now = 1_000
    const rl = createMemoryLimiter({ tokens: 2, windowMs: 10_000, max: 10, now: () => now })

    expect(rl.allow('1.2.3.4')).toBe(true)
    expect(rl.allow('1.2.3.4')).toBe(true)
    expect(rl.allow('1.2.3.4')).toBe(false)

    now += 10_000
    expect(rl.allow('1.2.3.4')).toBe(true)
  })

  it('respeita o teto máximo de entradas descartando a mais antiga', () => {
    const rl = createMemoryLimiter({ tokens: 1, windowMs: 60_000, max: 2, now: () => 1_000 })

    expect(rl.allow('ip-1')).toBe(true)
    expect(rl.allow('ip-2')).toBe(true)
    expect(rl.size()).toBe(2)

    expect(rl.allow('ip-3')).toBe(true)
    expect(rl.size()).toBe(2)
    // ip-1 foi descartado por ser o mais antigo, então volta a passar
    expect(rl.allow('ip-1')).toBe(true)
  })
})

describe('normalizeRateLimitKey', () => {
  it('mantém IPv4, UUID e hash inalterados', () => {
    expect(normalizeRateLimitKey('192.168.0.1')).toBe('192.168.0.1')
    expect(normalizeRateLimitKey('0195a3b0-1234-7000-8000-abcdef012345')).toBe('0195a3b0-1234-7000-8000-abcdef012345')
    const hash = 'a'.repeat(64)
    expect(normalizeRateLimitKey(hash)).toBe(hash)
  })

  it('agrupa endereços IPv6 da mesma sub-rede /64', () => {
    expect(normalizeRateLimitKey('2001:db8:abcd:0012::1')).toBe('2001:db8:abcd:12::/64')
    expect(normalizeRateLimitKey('2001:0db8:abcd:12:ffff:1234::9')).toBe('2001:db8:abcd:12::/64')
    expect(normalizeRateLimitKey('::1')).toBe('0:0:0:0::/64')
  })

  it('extrai IPv4 de endereços IPv4-mapped IPv6', () => {
    expect(normalizeRateLimitKey('::ffff:192.0.2.128')).toBe('192.0.2.128')
  })

  it('normaliza a parte IPv6 em chaves compostas hash:ip', () => {
    const hash = 'b'.repeat(64)
    expect(normalizeRateLimitKey(`${hash}:2001:db8:abcd:0012::42`)).toBe(`${hash}:2001:db8:abcd:12::/64`)
    expect(normalizeRateLimitKey(`${hash}:1.2.3.4`)).toBe(`${hash}:1.2.3.4`)
  })
})
