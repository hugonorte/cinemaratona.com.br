import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLogger, redact } from '../../server/lib/logger.ts'

describe('redact', () => {
  it('remove campos sensíveis em qualquer nível, sem diferenciar maiúsculas', () => {
    const input = {
      password: 'p',
      user: { email: 'pessoa@example.com', name: 'Ana' },
      headers: { Authorization: 'Bearer x', Cookie: 'cr_at=1', 'Set-Cookie': ['a'] },
      list: [{ access_token: 't', refresh_token: 'r', ok: 1 }],
    }
    const out = redact(input) as any
    expect(out.password).toBe('[REDACTED]')
    expect(out.user.email).toBe('[REDACTED]')
    expect(out.user.name).toBe('Ana')
    expect(out.headers.Authorization).toBe('[REDACTED]')
    expect(out.headers.Cookie).toBe('[REDACTED]')
    expect(out.headers['Set-Cookie']).toBe('[REDACTED]')
    expect(out.list[0]).toEqual({ access_token: '[REDACTED]', refresh_token: '[REDACTED]', ok: 1 })
    // Não altera o objeto original.
    expect(input.password).toBe('p')
  })

  it('remove campos sensíveis em camelCase, snake_case e kebab-case (tipos internos usam camelCase)', () => {
    const input = {
      user: { id: 'u1', passwordHash: '$2a$12$hash', PASSWORD_HASH: 'h2' },
      pair: { accessToken: 'jwt.a', refreshToken: 'jwt.r', expiresIn: 900 },
      'refresh-token': 'jwt.k',
    }
    const out = redact(input) as any
    expect(out.user).toEqual({ id: 'u1', passwordHash: '[REDACTED]', PASSWORD_HASH: '[REDACTED]' })
    expect(out.pair).toEqual({ accessToken: '[REDACTED]', refreshToken: '[REDACTED]', expiresIn: 900 })
    expect(out['refresh-token']).toBe('[REDACTED]')
  })

  it('remove segredos genéricos e as variáveis de ambiente secretas', () => {
    const input = {
      token: 't', secret: 's', apiKey: 'k', api_key: 'k2',
      env: {
        JWT_ACCESS_SECRETS: 'a', JWT_REFRESH_SECRETS: 'b', REDIS_REST_TOKEN: 'c',
        VITE_API_ACCESS_TOKEN: 'd', VITE_API_KEY: 'e', TMDB_ACCESS_TOKEN: 'h', TMDB_API_KEY: 'i',
        DATABASE_URL: 'mysql://u:senha@h/db',
        UPSTASH_REDIS_REST_TOKEN: 'f', ORIGIN_VERIFY_SECRET: 'g', LOG_LEVEL: 'info',
      },
      headers: { 'X-Origin-Verify': 'segredo-cloudflare' },
    }
    const out = redact(input) as any
    for (const k of ['token', 'secret', 'apiKey', 'api_key']) expect(out[k]).toBe('[REDACTED]')
    expect(out.headers['X-Origin-Verify']).toBe('[REDACTED]')
    expect(out.env.LOG_LEVEL).toBe('info')
    const { LOG_LEVEL: _, ...secrets } = out.env
    expect(Object.values(secrets).every(v => v === '[REDACTED]')).toBe(true)
  })

  it('não redige campos comuns que só se parecem com os sensíveis', () => {
    const out = redact({ tokens: 5, emailVerified: true, operationName: 'login', userId: 'u1' }) as any
    expect(out).toEqual({ tokens: 5, emailVerified: true, operationName: 'login', userId: 'u1' })
  })

  it('remove os parâmetros de SQL das mensagens de erro do driver (podem conter e-mail)', () => {
    const err = new Error('Failed query: select * from users where email = ?\nparams: pessoa@example.com')
    const out = redact({ error: err }) as any
    expect(JSON.stringify(out)).not.toContain('pessoa@example.com')
    expect(out.error.message).toContain('Failed query')
  })

  it('inclui a causa do erro', () => {
    const err = new Error('externo', { cause: Object.assign(new Error('interno'), { code: 'ECONNREFUSED' }) })
    const out = redact(err) as any
    expect(out.cause).toMatchObject({ message: 'interno', code: 'ECONNREFUSED' })
  })

  it('lida com referências circulares', () => {
    const a: any = { name: 'x' }
    a.self = a
    expect(() => redact(a)).not.toThrow()
  })
})

describe('createLogger', () => {
  afterEach(() => vi.restoreAllMocks())

  it('escreve uma linha JSON por evento, com redação', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const log = createLogger('info')
    log.info('login', { requestId: 'r1', operationName: 'login', variables: { email: 'a@b.c', password: 'segredo' } })
    expect(spy).toHaveBeenCalledTimes(1)
    const line = spy.mock.calls[0]![0] as string
    const parsed = JSON.parse(line)
    expect(parsed).toMatchObject({ level: 'info', msg: 'login', requestId: 'r1', operationName: 'login' })
    expect(line).not.toContain('segredo')
    expect(line).not.toContain('a@b.c')
  })

  it('respeita o nível mínimo', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const log = createLogger('warn')
    log.info('ignorado')
    log.debug('ignorado')
    log.warn('aviso')
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
