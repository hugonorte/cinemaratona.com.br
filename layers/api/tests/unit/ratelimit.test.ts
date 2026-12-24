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

import { enforceRateLimit, LIMITS, resetRateLimiters } from '../../server/lib/ratelimit.ts'

describe('ratelimit (otimização de comandos no Upstash)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.instances.length = 0
    mocks.limitFn.mockResolvedValue({ success: true })
    resetRateLimiters()
  })

  it('habilita ephemeralCache em memória (Map) para não gastar comandos com IPs já bloqueados', async () => {
    await enforceRateLimit('tmdbSearchIp', '1.2.3.4')
    expect(mocks.instances).toHaveLength(1)
    expect(mocks.instances[0]!.ephemeralCache).toBeInstanceOf(Map)
  })

  it.each(['tmdbSearchIp', 'tmdbFetchIp', 'searchUsersUser'] as const)(
    'usa fixedWindow no limite de leitura/descoberta %s',
    async (name) => {
      await enforceRateLimit(name, '1.2.3.4')
      expect(mocks.fixedWindow).toHaveBeenCalledWith(LIMITS[name].tokens, LIMITS[name].window)
      expect(mocks.slidingWindow).not.toHaveBeenCalled()
    },
  )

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

  it('lança RATE_LIMITED quando o limite é excedido', async () => {
    mocks.limitFn.mockResolvedValueOnce({ success: false })
    await expect(enforceRateLimit('tmdbSearchIp', '1.2.3.4')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })
})
