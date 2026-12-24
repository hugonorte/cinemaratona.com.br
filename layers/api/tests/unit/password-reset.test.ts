import { describe, expect, it, vi } from 'vitest'
import {
  PASSWORD_RESET_TTL_SECONDS,
  generateResetToken,
  hashResetToken,
  requestPasswordReset,
  resetPassword,
} from '../../server/services/password-reset.service.ts'

function createMemoryRedis() {
  const store = new Map<string, { value: unknown, ex?: number }>()
  return {
    store,
    async set(key: string, value: unknown, opts?: { ex?: number }) {
      store.set(key, { value, ex: opts?.ex })
    },
    async getdel<T>(key: string): Promise<T | null> {
      const entry = store.get(key)
      if (!entry) return null
      store.delete(key)
      return entry.value as T
    },
  }
}

describe('password-reset.service', () => {
  it('generateResetToken gera tokens criptográficos únicos e hashResetToken retorna SHA-256 hex', async () => {
    const a = generateResetToken()
    const b = generateResetToken()
    expect(a.length).toBeGreaterThanOrEqual(40)
    expect(a).not.toBe(b)
    expect(await hashResetToken(a)).toMatch(/^[0-9a-f]{64}$/)
    expect(await hashResetToken(a)).toBe(await hashResetToken(a))
  })

  it('requestPasswordReset retorna true sem enviar e-mail quando usuário não existe (anti-enumeração)', async () => {
    const redis = createMemoryRedis()
    const sendEmail = vi.fn()
    const enforceLimit = vi.fn().mockResolvedValue(undefined)

    const ok = await requestPasswordReset(
      { email: 'naoexiste@example.test', ip: '203.0.113.10', locale: 'pt-BR' },
      {
        enforceRateLimit: enforceLimit,
        findUserByEmail: vi.fn().mockResolvedValue(null),
        redis,
        sendEmail,
        appOrigin: 'https://cinemaratona.com.br',
      },
    )

    expect(ok).toBe(true)
    expect(enforceLimit).toHaveBeenCalledTimes(3)
    expect(sendEmail).not.toHaveBeenCalled()
    expect(redis.store.size).toBe(0)
  })

  it('requestPasswordReset salva apenas o hash do token no Redis com TTL e envia o link por e-mail', async () => {
    const redis = createMemoryRedis()
    const sendEmail = vi.fn().mockResolvedValue(undefined)
    const user = { id: 'u-1', name: 'Ana', email: 'ana@example.test', locale: 'pt-BR' }

    const ok = await requestPasswordReset(
      { email: '  ANA@example.test ', ip: '203.0.113.11', locale: 'pt-BR' },
      {
        enforceRateLimit: vi.fn().mockResolvedValue(undefined),
        findUserByEmail: vi.fn().mockResolvedValue(user),
        redis,
        resetKey: (hash: string) => `cr:test:auth:pwd-reset:${hash}`,
        sendEmail,
        appOrigin: 'https://cinemaratona.com.br',
      },
    )

    expect(ok).toBe(true)
    expect(sendEmail).toHaveBeenCalledTimes(1)
    const sent = sendEmail.mock.calls[0]![0] as { to: string, text: string }
    expect(sent.to).toBe('ana@example.test')
    const match = sent.text.match(/redefinir-senha\?token=([A-Za-z0-9_-]+)/)
    expect(match).toBeTruthy()
    const rawToken = match![1]!
    const storedKey = [...redis.store.keys()][0]!
    expect(storedKey).not.toContain(rawToken)
    expect(storedKey).toContain(await hashResetToken(rawToken))
    expect(redis.store.get(storedKey)).toEqual({ value: { userId: 'u-1' }, ex: PASSWORD_RESET_TTL_SECONDS })
  })

  it('resetPassword consome o token atomicamente (uso único), atualiza hash e invalida sessões antigas', async () => {
    const redis = createMemoryRedis()
    const rawToken = generateResetToken()
    const tokenHash = await hashResetToken(rawToken)
    await redis.set(`cr:test:auth:pwd-reset:${tokenHash}`, { userId: 'u-1' }, { ex: PASSWORD_RESET_TTL_SECONDS })

    const updatePasswordHash = vi.fn().mockResolvedValue(undefined)
    const invalidateSessions = vi.fn().mockResolvedValue(undefined)

    const deps = {
      enforceRateLimit: vi.fn().mockResolvedValue(undefined),
      redis,
      resetKey: (hash: string) => `cr:test:auth:pwd-reset:${hash}`,
      findUserById: vi.fn().mockResolvedValue({ id: 'u-1' }),
      hashPassword: vi.fn().mockResolvedValue('$2b$04$newhash'),
      updatePasswordHash,
      invalidateSessions,
    }

    const ok = await resetPassword(
      { token: rawToken, password: 'NovaSenha123!', passwordConfirmation: 'NovaSenha123!', ip: '203.0.113.20' },
      deps,
    )
    expect(ok).toBe(true)
    expect(updatePasswordHash).toHaveBeenCalledWith('u-1', '$2b$04$newhash')
    expect(invalidateSessions).toHaveBeenCalledWith('u-1')

    // Segunda tentativa com o mesmo token deve falhar (uso único).
    await expect(
      resetPassword(
        { token: rawToken, password: 'NovaSenha123!', passwordConfirmation: 'NovaSenha123!', ip: '203.0.113.20' },
        deps,
      ),
    ).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })
  })

  it('resetPassword rejeita confirmação divergente ou senha fraca sem consumir o token', async () => {
    const redis = createMemoryRedis()
    const rawToken = generateResetToken()
    const tokenHash = await hashResetToken(rawToken)
    const key = `cr:test:auth:pwd-reset:${tokenHash}`
    await redis.set(key, { userId: 'u-1' }, { ex: PASSWORD_RESET_TTL_SECONDS })

    const deps = {
      enforceRateLimit: vi.fn().mockResolvedValue(undefined),
      redis,
      resetKey: (hash: string) => `cr:test:auth:pwd-reset:${hash}`,
      findUserById: vi.fn().mockResolvedValue({ id: 'u-1' }),
      hashPassword: vi.fn(),
      updatePasswordHash: vi.fn(),
      invalidateSessions: vi.fn(),
    }

    await expect(
      resetPassword({ token: rawToken, password: 'NovaSenha123!', passwordConfirmation: 'Outra123!', ip: '203.0.113.21' }, deps),
    ).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })

    await expect(
      resetPassword({ token: rawToken, password: 'fraca', passwordConfirmation: 'fraca', ip: '203.0.113.21' }, deps),
    ).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })

    // Token continua intacto no Redis porque a validação falhou antes do consumo.
    expect(redis.store.has(key)).toBe(true)
  })
})
