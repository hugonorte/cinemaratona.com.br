import { describe, expect, it } from 'vitest'
import { getEnv } from '../../server/lib/env.ts'
import { LIMITS } from '../../server/lib/ratelimit.ts'
import { hashPassword } from '../../server/lib/password.ts'
import { getRedis, rkey } from '../../server/lib/redis.ts'
import { verifyAccessToken, verifyRefreshToken } from '../../server/lib/jwt.ts'
import { issueSession, jwtConfig, login, revokeSession, rotateRefresh } from '../../server/services/auth.service.ts'
import { createUser } from '../../server/services/user.service.ts'
import { rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

let seq = 0
async function newUser(password = 'senha-segura-123') {
  seq += 1
  return createUser({ name: `Usuária ${seq}`, email: `auth${seq}.${Date.now()}@example.test`, password, locale: 'pt-BR' })
}

describe('issueSession', () => {
  it('emite par de tokens e registra o refresh na lista de permissão', async () => {
    const user = await newUser()
    const pair = await issueSession(user.id)
    const access = await verifyAccessToken(jwtConfig(), pair.accessToken)
    const refresh = await verifyRefreshToken(jwtConfig(), pair.refreshToken)
    expect(access.sub).toBe(user.id)
    expect(refresh.sub).toBe(user.id)
    const stored = await getRedis().get<{ userId: string, fam: string }>(rkey('auth', 'rt', refresh.jti))
    expect(stored).toEqual({ userId: user.id, fam: refresh.fam })
    const ttl = await getRedis().ttl(rkey('auth', 'rt', refresh.jti))
    expect(ttl).toBeGreaterThan(getEnv().JWT_REFRESH_TTL_SECONDS - 10)
  })
})

describe('rotateRefresh', () => {
  it('rotação normal: novo par na mesma família e o refresh antigo sai da lista', async () => {
    const user = await newUser()
    const first = await issueSession(user.id)
    const old = await verifyRefreshToken(jwtConfig(), first.refreshToken)

    const { userId, pair } = await rotateRefresh(first.refreshToken)
    expect(userId).toBe(user.id)
    const next = await verifyRefreshToken(jwtConfig(), pair.refreshToken)
    expect(next.fam).toBe(old.fam)
    expect(next.jti).not.toBe(old.jti)
    expect(await getRedis().exists(rkey('auth', 'rt', old.jti))).toBe(0)
    expect(await getRedis().exists(rkey('auth', 'rt', next.jti))).toBe(1)
  })

  it('dois pedidos paralelos dentro da tolerância recebem o mesmo par', async () => {
    const user = await newUser()
    const first = await issueSession(user.id)
    const [a, b, c] = await Promise.all([
      rotateRefresh(first.refreshToken),
      rotateRefresh(first.refreshToken),
      rotateRefresh(first.refreshToken),
    ])
    expect(a.pair.refreshToken).toBe(b.pair.refreshToken)
    expect(a.pair.refreshToken).toBe(c.pair.refreshToken)
    expect(a.pair.accessToken).toBe(b.pair.accessToken)
    // A família continua válida: o novo refresh funciona.
    await expect(rotateRefresh(a.pair.refreshToken)).resolves.toBeDefined()
  })

  it('reuso fora da tolerância revoga a família inteira', async () => {
    const user = await newUser()
    const first = await issueSession(user.id)
    const { pair: second } = await rotateRefresh(first.refreshToken)
    const old = await verifyRefreshToken(jwtConfig(), first.refreshToken)

    // Simula o fim da janela de 10 s.
    await getRedis().del(rkey('auth', 'rt-grace', old.jti))

    await expect(rotateRefresh(first.refreshToken)).rejects.toMatchObject({
      message: 'Invalid refresh token',
      extensions: { code: 'UNAUTHENTICATED' },
    })
    expect(await getRedis().exists(rkey('auth', 'fam', old.fam, 'revoked'))).toBe(1)
    // O token legítimo mais novo também deixa de funcionar.
    await expect(rotateRefresh(second.refreshToken)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
  })

  it('rejeita access token, lixo e refresh de usuário apagado', async () => {
    const user = await newUser()
    const pair = await issueSession(user.id)
    await expect(rotateRefresh(pair.accessToken)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
    await expect(rotateRefresh('lixo')).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })

    const gone = await newUser()
    const gonePair = await issueSession(gone.id)
    await (await testDb()).query('DELETE FROM users WHERE id = ?', [gone.id])
    await expect(rotateRefresh(gonePair.refreshToken)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
  })

  it('revokeSession revoga a família e apaga o jti', async () => {
    const user = await newUser()
    const pair = await issueSession(user.id)
    const claims = await verifyRefreshToken(jwtConfig(), pair.refreshToken)
    await revokeSession(pair.refreshToken)
    expect(await getRedis().exists(rkey('auth', 'rt', claims.jti))).toBe(0)
    expect(await getRedis().exists(rkey('auth', 'fam', claims.fam, 'revoked'))).toBe(1)
    await expect(rotateRefresh(pair.refreshToken)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
  })
})

describe('login', () => {
  it('credenciais inválidas → "Invalid credentials" (sem revelar se o e-mail existe)', async () => {
    const user = await newUser()
    await expect(login({ email: user.email, password: 'senha-errada-1', ip: '203.0.113.1' }))
      .rejects.toMatchObject({ message: 'Invalid credentials', extensions: { code: 'UNAUTHENTICATED' } })
    await expect(login({ email: 'ninguem@example.test', password: 'senha-errada-1', ip: '203.0.113.1' }))
      .rejects.toMatchObject({ message: 'Invalid credentials', extensions: { code: 'UNAUTHENTICATED' } })
  })

  it('e-mail é normalizado (maiúsculas e espaços)', async () => {
    const user = await newUser()
    const result = await login({ email: `  ${user.email.toUpperCase()} `, password: 'senha-segura-123', ip: '203.0.113.2' })
    expect(result.user.id).toBe(user.id)
  })

  it('rate limit dispara na 6ª tentativa para o mesmo (e-mail, IP), mas não bloqueia outro IP', async () => {
    const user = await newUser()
    for (let i = 1; i <= 5; i++) {
      await expect(login({ email: user.email, password: 'senha-errada-1', ip: '203.0.113.10' }))
        .rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
    }
    // No mesmo IP, a 6ª tentativa é bloqueada mesmo com a senha certa.
    await expect(login({ email: user.email, password: 'senha-segura-123', ip: '203.0.113.10' }))
      .rejects.toMatchObject({
        message: 'Muitas tentativas. Tente novamente mais tarde.',
        extensions: { code: 'RATE_LIMITED', http: { status: 429 } },
      })
    // Em outro IP (usuário legítimo), o login continua funcionando (sem lockout DoS).
    const ok = await login({ email: user.email, password: 'senha-segura-123', ip: '203.0.113.99' })
    expect(ok.user.id).toBe(user.id)
  })

  it('teto global por e-mail bloqueia ataque distribuído em múltiplos IPs', async () => {
    const user = await newUser()
    const total = LIMITS.loginEmail.tokens
    expect(total).toBeGreaterThanOrEqual(25)
    for (let i = 1; i <= total; i++) {
      await expect(login({ email: user.email, password: 'senha-errada-1', ip: `198.51.100.${i}` }))
        .rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } })
    }
    await expect(login({ email: user.email, password: 'senha-segura-123', ip: '198.51.100.250' }))
      .rejects.toMatchObject({
        message: 'Muitas tentativas. Tente novamente mais tarde.',
        extensions: { code: 'RATE_LIMITED', http: { status: 429 } },
      })
  })

  it('rehash transparente quando o custo do hash difere de BCRYPT_COST', async () => {
    const user = await newUser()
    const laravelHash = (await hashPassword('senha-legada-123', 5)).replace(/^\$2[ab]\$/, '$2y$')
    await (await testDb()).query('UPDATE users SET password_hash = ? WHERE id = ?', [laravelHash, user.id])

    await login({ email: user.email, password: 'senha-legada-123', ip: '203.0.113.50' })
    const [row] = await rows<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', [user.id])
    expect(row!.password_hash).toMatch(new RegExp(`^\\$2[ab]\\$0${getEnv().BCRYPT_COST}\\$`))
  })
})
