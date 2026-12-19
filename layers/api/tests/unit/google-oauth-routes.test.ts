import { createEvent } from 'h3'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  enforceRateLimit: vi.fn(),
  getClientIp: vi.fn(() => '127.0.0.1'),
  startGoogleOauth: vi.fn(),
  completeGoogleOauth: vi.fn(),
  setAuthCookies: vi.fn(),
  oauthStateCookieName: vi.fn(() => 'cr_oauth'),
  runWithRequestDb: vi.fn((_cfEnv: unknown, fn: () => unknown) => fn()),
  getEnv: vi.fn(() => ({ NODE_ENV: 'development' })),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
}))

vi.mock('../../server/lib/ratelimit.ts', () => ({ enforceRateLimit: mocks.enforceRateLimit }))
vi.mock('../../server/lib/client-ip.ts', () => ({ getClientIp: mocks.getClientIp }))
vi.mock('../../server/lib/auth-cookies.ts', () => ({ setAuthCookies: mocks.setAuthCookies }))
vi.mock('../../server/db/client.ts', () => ({ runWithRequestDb: mocks.runWithRequestDb }))
vi.mock('../../server/lib/env.ts', () => ({ getEnv: mocks.getEnv }))
vi.mock('../../server/lib/log.ts', () => ({
  getLogger: () => ({ warn: mocks.loggerWarn, error: mocks.loggerError }),
}))
vi.mock('../../server/services/google-oauth.service.ts', async () => {
  const actual = await vi.importActual<typeof import('../../server/services/google-oauth.service.ts')>(
    '../../server/services/google-oauth.service.ts',
  )
  return {
    ...actual,
    startGoogleOauth: mocks.startGoogleOauth,
    completeGoogleOauth: mocks.completeGoogleOauth,
    oauthStateCookieName: mocks.oauthStateCookieName,
  }
})

import startHandler from '../../server/api/auth/google/index.get.ts'
import callbackHandler from '../../server/api/auth/google/callback.get.ts'
import { GoogleOauthError } from '../../server/services/google-oauth.service.ts'

function makeEvent(url: string, headers: Record<string, string> = {}) {
  const req = new IncomingMessage(new Socket())
  req.url = url
  req.method = 'GET'
  req.headers = headers
  const res = new ServerResponse(req)
  return createEvent(req, res)
}

describe('rotas Nitro do Google OAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.enforceRateLimit.mockResolvedValue(undefined)
  })

  it('GET /api/auth/google grava cookie HttpOnly de state e redireciona para o Google', async () => {
    mocks.startGoogleOauth.mockResolvedValue({
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth?state=st-ok',
      state: 'st-ok',
      ttlSeconds: 600,
    })

    const event = makeEvent('/api/auth/google?redirect=%2Fmovie%2F42')
    await startHandler(event)

    expect(mocks.startGoogleOauth).toHaveBeenCalledWith('/movie/42')
    expect(event.node.res.statusCode).toBe(302)
    expect(event.node.res.getHeader('location')).toBe('https://accounts.google.com/o/oauth2/v2/auth?state=st-ok')
    expect(event.node.res.getHeader('cache-control')).toBe('no-store')
    const setCookieHeader = String(event.node.res.getHeader('set-cookie'))
    expect(setCookieHeader).toContain('cr_oauth=st-ok')
    expect(setCookieHeader).toContain('HttpOnly')
    expect(setCookieHeader).toContain('SameSite=Lax')
  })

  it('GET /api/auth/google/callback trata cancelamento do usuário', async () => {
    const event = makeEvent('/api/auth/google/callback?error=access_denied', { cookie: 'cr_oauth=st-1' })
    await callbackHandler(event)

    expect(event.node.res.statusCode).toBe(302)
    expect(event.node.res.getHeader('location')).toBe('/login?auth_error=oauth_cancelled')
    expect(mocks.completeGoogleOauth).not.toHaveBeenCalled()
  })

  it('GET /api/auth/google/callback emite cookies de sessão e redireciona para /perfil/{username} quando redirect é /', async () => {
    const pair = { accessToken: 'at', refreshToken: 'rt', accessExpiresIn: 900, refreshExpiresIn: 3600 }
    mocks.completeGoogleOauth.mockResolvedValue({
      user: { id: 'u-1', name: 'Ana', username: 'ana', email: 'ana@ex.com', locale: 'pt-BR' },
      pair,
      redirect: '/',
    })

    const event = makeEvent('/api/auth/google/callback?code=c-1&state=st-1', { cookie: 'cr_oauth=st-1' })
    await callbackHandler(event)

    expect(mocks.completeGoogleOauth).toHaveBeenCalledWith({
      code: 'c-1',
      state: 'st-1',
      cookieState: 'st-1',
      locale: 'pt-BR',
    })
    expect(mocks.setAuthCookies).toHaveBeenCalledWith(event, pair)
    expect(event.node.res.statusCode).toBe(302)
    expect(event.node.res.getHeader('location')).toBe('/perfil/ana')
  })

  it('GET /api/auth/google/callback preserva destino específico e mapeia erro oauth_email_exists', async () => {
    mocks.completeGoogleOauth.mockRejectedValueOnce(new GoogleOauthError('oauth_email_exists'))
    const errEvent = makeEvent('/api/auth/google/callback?code=c-1&state=st-1', { cookie: 'cr_oauth=st-1' })
    await callbackHandler(errEvent)
    expect(errEvent.node.res.getHeader('location')).toBe('/login?auth_error=oauth_email_exists')
  })
})
