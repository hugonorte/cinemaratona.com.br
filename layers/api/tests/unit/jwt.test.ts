import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import type { JwtConfig } from '../../server/lib/jwt.ts'
import {
  parseKeyList,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../server/lib/jwt.ts'

const S1 = 'a'.repeat(32)
const S2 = 'b'.repeat(40)
const S3 = 'c'.repeat(32)
const S4 = 'd'.repeat(32)

function config(overrides: Partial<JwtConfig> = {}): JwtConfig {
  return {
    accessKeys: parseKeyList(`k1:${S1}`),
    refreshKeys: parseKeyList(`r1:${S3}`),
    issuer: 'https://test.local',
    audience: 'cinemaratona',
    accessTtlSeconds: 900,
    refreshTtlSeconds: 3600,
    ...overrides,
  }
}

describe('parseKeyList', () => {
  it('lê "kid:segredo,kid:segredo" na ordem', () => {
    const keys = parseKeyList(`new:${S2}, old:${S1}`)
    expect(keys.map(k => k.kid)).toEqual(['new', 'old'])
  })
  it('rejeita segredo com menos de 32 bytes', () => {
    expect(() => parseKeyList('k1:curto')).toThrow()
  })
  it('rejeita lista vazia ou item sem kid', () => {
    expect(() => parseKeyList('')).toThrow()
    expect(() => parseKeyList(S1)).toThrow()
  })
})

describe('tokens de acesso e de refresh', () => {
  it('emite e verifica um access token com as claims da seção 7.2', async () => {
    const cfg = config()
    const { token, jti } = await signAccessToken(cfg, 'user-1')
    const claims = await verifyAccessToken(cfg, token)
    expect(claims.sub).toBe('user-1')
    expect(claims.jti).toBe(jti)
    expect(claims.typ).toBe('access')
    expect(claims.iss).toBe('https://test.local')
    expect(claims.aud).toBe('cinemaratona')
    expect(claims.exp - claims.iat).toBe(900)
    expect(claims.nbf).toBeDefined()
  })

  it('refresh token carrega a família de rotação', async () => {
    const cfg = config()
    const { token } = await signRefreshToken(cfg, 'user-1', 'fam-1')
    const claims = await verifyRefreshToken(cfg, token)
    expect(claims.fam).toBe('fam-1')
    expect(claims.typ).toBe('refresh')
    expect(claims.exp - claims.iat).toBe(3600)
  })

  it('refresh token é rejeitado como access token', async () => {
    // Mesmo com o MESMO segredo nos dois tipos, a claim typ impede o uso cruzado.
    const cfg = config({ refreshKeys: parseKeyList(`k1:${S1}`) })
    const { token } = await signRefreshToken(cfg, 'user-1', 'fam-1')
    await expect(verifyAccessToken(cfg, token)).rejects.toThrow()
  })

  it('access token é rejeitado como refresh token', async () => {
    const cfg = config({ refreshKeys: parseKeyList(`k1:${S1}`) })
    const { token } = await signAccessToken(cfg, 'user-1')
    await expect(verifyRefreshToken(cfg, token)).rejects.toThrow()
  })

  it('segredos distintos: refresh assinado com a chave de refresh não passa na de access', async () => {
    const cfg = config()
    const { token } = await signRefreshToken(cfg, 'user-1', 'fam-1')
    await expect(verifyAccessToken(cfg, token)).rejects.toThrow()
  })

  it('o primeiro item assina (kid no header) e a chave antiga da lista continua aceita', async () => {
    const old = config({ accessKeys: parseKeyList(`old:${S1}`) })
    const { token: oldToken } = await signAccessToken(old, 'user-1')

    const rotated = config({ accessKeys: parseKeyList(`new:${S2},old:${S1}`) })
    await expect(verifyAccessToken(rotated, oldToken)).resolves.toMatchObject({ sub: 'user-1' })

    const { token: newToken } = await signAccessToken(rotated, 'user-1')
    const header = JSON.parse(Buffer.from(newToken.split('.')[0]!, 'base64url').toString())
    expect(header).toMatchObject({ alg: 'HS256', kid: 'new' })
  })

  it('chave removida da lista deixa de ser aceita', async () => {
    const old = config({ accessKeys: parseKeyList(`old:${S1}`) })
    const { token } = await signAccessToken(old, 'user-1')
    const cfg = config({ accessKeys: parseKeyList(`new:${S4}`) })
    await expect(verifyAccessToken(cfg, token)).rejects.toThrow()
  })

  it('iss e aud errados são rejeitados', async () => {
    const cfg = config()
    const { token: t1 } = await signAccessToken(config({ issuer: 'https://evil.local' }), 'user-1')
    await expect(verifyAccessToken(cfg, t1)).rejects.toThrow()
    const { token: t2 } = await signAccessToken(config({ audience: 'outra' }), 'user-1')
    await expect(verifyAccessToken(cfg, t2)).rejects.toThrow()
  })

  it('token expirado é rejeitado', async () => {
    const cfg = config()
    const now = Math.floor(Date.now() / 1000)
    const token = await new SignJWT({ typ: 'access' })
      .setProtectedHeader({ alg: 'HS256', kid: 'k1' })
      .setIssuer(cfg.issuer)
      .setAudience(cfg.audience)
      .setSubject('user-1')
      .setJti('j')
      .setIssuedAt(now - 100)
      .setNotBefore(now - 100)
      .setExpirationTime(now - 10)
      .sign(new TextEncoder().encode(S1))
    await expect(verifyAccessToken(cfg, token)).rejects.toThrow()
  })

  it('rejeita algoritmo diferente de HS256 e lixo', async () => {
    const cfg = config()
    await expect(verifyAccessToken(cfg, 'nao.e.jwt')).rejects.toThrow()
    const unsigned = `${Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 'x', typ: 'access' })).toString('base64url')}.`
    await expect(verifyAccessToken(cfg, unsigned)).rejects.toThrow()
  })
})
