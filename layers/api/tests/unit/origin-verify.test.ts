import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { constantTimeEqual, isOriginVerified, ORIGIN_VERIFY_HEADER } from '../../server/lib/origin-verify.ts'
import originVerifyMiddleware from '../../server/middleware/00.origin-verify.ts'
import * as envMod from '../../server/lib/env.ts'

const SECRET = 'a'.repeat(32)

describe('constantTimeEqual', () => {
  it('retorna true para strings idênticas', () => {
    expect(constantTimeEqual(SECRET, SECRET)).toBe(true)
  })

  it('retorna false para strings diferentes de mesmo tamanho ou tamanhos distintos', () => {
    expect(constantTimeEqual(SECRET, `${'a'.repeat(31)}b`)).toBe(false)
    expect(constantTimeEqual(SECRET, 'curto')).toBe(false)
    expect(constantTimeEqual('', SECRET)).toBe(false)
  })
})

describe('isOriginVerified', () => {
  it('libera qualquer requisição quando o segredo não está configurado', () => {
    expect(isOriginVerified({ secret: undefined, header: undefined, method: 'POST', path: '/api/graphql' })).toBe(true)
  })

  it('libera quando o header bate com o segredo', () => {
    expect(isOriginVerified({ secret: SECRET, header: SECRET, method: 'POST', path: '/api/graphql' })).toBe(true)
  })

  it('bloqueia quando o header está ausente ou incorreto', () => {
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'POST', path: '/api/graphql' })).toBe(false)
    expect(isOriginVerified({ secret: SECRET, header: 'errado', method: 'GET', path: '/' })).toBe(false)
  })

  it('libera apenas GET /up puro (sem ?deep=1 ou ?deep=true) mesmo sem header', () => {
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'GET', path: '/up' })).toBe(true)
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'GET', path: '/up?deep=0' })).toBe(true)
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'GET', path: '/up?deep=1' })).toBe(false)
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'GET', path: '/up?deep=true' })).toBe(false)
    expect(isOriginVerified({ secret: SECRET, header: undefined, method: 'POST', path: '/up' })).toBe(false)
  })
})

describe('middleware 00.origin-verify', () => {
  afterEach(() => vi.restoreAllMocks())

  function makeApp() {
    const app = createApp()
    app.use(originVerifyMiddleware)
    app.use('/api/graphql', defineEventHandler(() => ({ ok: true })))
    app.use('/up', defineEventHandler(() => ({ status: 'ok' })))
    return toWebHandler(app)
  }

  it('retorna 403 quando ORIGIN_VERIFY_SECRET está definido e o header falta ou é inválido', async () => {
    vi.spyOn(envMod, 'getEnv').mockReturnValue({ ORIGIN_VERIFY_SECRET: SECRET } as any)
    const handler = makeApp()

    const noHeader = await handler(new Request('http://localhost/api/graphql', { method: 'POST' }))
    expect(noHeader.status).toBe(403)

    const wrongHeader = await handler(new Request('http://localhost/api/graphql', {
      method: 'POST',
      headers: { [ORIGIN_VERIFY_HEADER]: 'errado' },
    }))
    expect(wrongHeader.status).toBe(403)

    const deepUp = await handler(new Request('http://localhost/up?deep=1'))
    expect(deepUp.status).toBe(403)
  })

  it('permite requisição com header válido e permite GET /up puro sem header', async () => {
    vi.spyOn(envMod, 'getEnv').mockReturnValue({ ORIGIN_VERIFY_SECRET: SECRET } as any)
    const handler = makeApp()

    const valid = await handler(new Request('http://localhost/api/graphql', {
      method: 'POST',
      headers: { [ORIGIN_VERIFY_HEADER]: SECRET },
    }))
    expect(valid.status).toBe(200)

    const pureUp = await handler(new Request('http://localhost/up'))
    expect(pureUp.status).toBe(200)
  })

  it('permite requisição normalmente quando ORIGIN_VERIFY_SECRET não está definido', async () => {
    vi.spyOn(envMod, 'getEnv').mockReturnValue({ ORIGIN_VERIFY_SECRET: undefined } as any)
    const handler = makeApp()

    const res = await handler(new Request('http://localhost/api/graphql', { method: 'POST' }))
    expect(res.status).toBe(200)
  })
})
