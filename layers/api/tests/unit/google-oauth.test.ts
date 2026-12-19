import { createHash } from 'node:crypto'
import { generateKeyPair, SignJWT } from 'jose'
import { describe, expect, it, vi } from 'vitest'
import {
  buildGoogleAuthUrl,
  deriveOauthName,
  exchangeGoogleCode,
  generateOauthParameters,
  googleCallbackUrl,
  sanitizeRedirect,
  timingSafeEqualString,
  verifyGoogleIdToken,
} from '../../server/lib/google-oauth.ts'
import { GoogleOauthError, resolveGoogleUser } from '../../server/services/google-oauth.service.ts'

describe('google-oauth lib', () => {
  describe('sanitizeRedirect', () => {
    it('aceita caminhos relativos internos', () => {
      expect(sanitizeRedirect('/filme/123')).toBe('/filme/123')
      expect(sanitizeRedirect('/perfil/ana?aba=filmes')).toBe('/perfil/ana?aba=filmes')
    })

    it('bloqueia open redirects e retorna /', () => {
      expect(sanitizeRedirect(undefined)).toBe('/')
      expect(sanitizeRedirect('')).toBe('/')
      expect(sanitizeRedirect('https://evil.com')).toBe('/')
      expect(sanitizeRedirect('//evil.com/phish')).toBe('/')
      expect(sanitizeRedirect('/\\evil.com')).toBe('/')
      expect(sanitizeRedirect('/ok\r\nSet-Cookie: a=1')).toBe('/')
    })
  })

  describe('generateOauthParameters', () => {
    it('gera state, nonce e PKCE S256 válido', async () => {
      const p = await generateOauthParameters()
      expect(p.state.length).toBeGreaterThanOrEqual(32)
      expect(p.nonce.length).toBeGreaterThanOrEqual(32)
      expect(p.codeVerifier.length).toBeGreaterThanOrEqual(43)

      const expectedChallenge = createHash('sha256').update(p.codeVerifier).digest('base64url')
      expect(p.codeChallenge).toBe(expectedChallenge)
    })
  })

  describe('buildGoogleAuthUrl & googleCallbackUrl', () => {
    it('remove barra final da origem ao montar callback', () => {
      expect(googleCallbackUrl('https://cinemaratona.com.br/')).toBe('https://cinemaratona.com.br/api/auth/google/callback')
      expect(googleCallbackUrl('http://localhost:3000')).toBe('http://localhost:3000/api/auth/google/callback')
    })

    it('monta URL de autorização com PKCE S256 e escopos mínimos', () => {
      const raw = buildGoogleAuthUrl({
        clientId: 'cid-123',
        redirectUri: 'http://localhost:3000/api/auth/google/callback',
        state: 'st-1',
        nonce: 'nn-1',
        codeChallenge: 'cc-1',
      })
      const url = new URL(raw)
      expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
      expect(url.searchParams.get('client_id')).toBe('cid-123')
      expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:3000/api/auth/google/callback')
      expect(url.searchParams.get('response_type')).toBe('code')
      expect(url.searchParams.get('scope')).toBe('openid email profile')
      expect(url.searchParams.get('state')).toBe('st-1')
      expect(url.searchParams.get('nonce')).toBe('nn-1')
      expect(url.searchParams.get('code_challenge')).toBe('cc-1')
      expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    })
  })

  describe('verifyGoogleIdToken', () => {
    async function makeSignedToken(claims: Record<string, unknown>) {
      const { privateKey, publicKey } = await generateKeyPair('RS256')
      const token = await new SignJWT(claims)
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey)
      return { token, publicKey }
    }

    it('valida assinatura, audience, issuer, nonce e email_verified', async () => {
      const { token, publicKey } = await makeSignedToken({
        iss: 'https://accounts.google.com',
        aud: 'cid-123',
        sub: 'google-sub-999',
        email: 'Ana@Example.com',
        email_verified: true,
        name: 'Ana Souza',
        nonce: 'nonce-ok',
      })
      const identity = await verifyGoogleIdToken(
        token,
        { clientId: 'cid-123', nonce: 'nonce-ok' },
        publicKey,
      )
      expect(identity).toEqual({
        sub: 'google-sub-999',
        email: 'ana@example.com',
        name: 'Ana Souza',
      })
    })

    it('rejeita quando nonce diverge', async () => {
      const { token, publicKey } = await makeSignedToken({
        iss: 'https://accounts.google.com',
        aud: 'cid-123',
        sub: 'google-sub-999',
        email: 'ana@example.com',
        email_verified: true,
        nonce: 'outro-nonce',
      })
      await expect(
        verifyGoogleIdToken(token, { clientId: 'cid-123', nonce: 'nonce-ok' }, publicKey),
      ).rejects.toThrow()
    })

    it('rejeita quando email_verified não é true', async () => {
      const { token, publicKey } = await makeSignedToken({
        iss: 'https://accounts.google.com',
        aud: 'cid-123',
        sub: 'google-sub-999',
        email: 'ana@example.com',
        email_verified: false,
        nonce: 'nonce-ok',
      })
      await expect(
        verifyGoogleIdToken(token, { clientId: 'cid-123', nonce: 'nonce-ok' }, publicKey),
      ).rejects.toThrow()
    })
  })

  describe('exchangeGoogleCode', () => {
    it('envia code_verifier e extrai id_token', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id_token: 'jwt.token.here' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      const res = await exchangeGoogleCode({
        code: 'auth-code',
        codeVerifier: 'verifier-123',
        clientId: 'cid',
        clientSecret: 'csec',
        redirectUri: 'http://localhost:3000/api/auth/google/callback',
        fetchImpl: fetchMock as unknown as typeof fetch,
      })
      expect(res.idToken).toBe('jwt.token.here')
      expect(fetchMock).toHaveBeenCalledOnce()
      const [, init] = fetchMock.mock.calls[0]!
      expect(String(init.body)).toContain('code_verifier=verifier-123')
      expect(String(init.body)).toContain('grant_type=authorization_code')
    })
  })

  describe('deriveOauthName & timingSafeEqualString', () => {
    it('usa nome do Google quando válido e cai para e-mail quando curto/vazio', () => {
      expect(deriveOauthName('Maria Silva', 'maria@ex.com')).toBe('Maria Silva')
      expect(deriveOauthName('  ', 'cinemaniaco@ex.com')).toBe('cinemaniaco')
      expect(deriveOauthName('A', 'ab@ex.com')).toBe('Usuario')
    })

    it('compara strings em tempo constante', () => {
      expect(timingSafeEqualString('abc123', 'abc123')).toBe(true)
      expect(timingSafeEqualString('abc123', 'abc124')).toBe(false)
      expect(timingSafeEqualString('abc', 'abcd')).toBe(false)
    })
  })
})

describe('resolveGoogleUser (account linking seguro)', () => {
  const baseUser = {
    id: 'u-1',
    name: 'Ana Souza',
    username: 'ana-souza',
    email: 'ana@example.com',
    emailVerifiedAt: null as Date | null,
    passwordHash: 'hash' as string | null,
    locale: 'pt-BR',
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  it('retorna usuário existente quando o sub do Google já está vinculado', async () => {
    const deps = {
      findUserByOauthAccount: vi.fn().mockResolvedValue(baseUser),
      findUserByEmail: vi.fn(),
      linkOauthAccount: vi.fn(),
      createOauthUser: vi.fn(),
    }
    const user = await resolveGoogleUser(
      { sub: 'sub-1', email: 'ana@example.com', name: 'Ana Souza' },
      'pt-BR',
      deps,
    )
    expect(user).toBe(baseUser)
    expect(deps.findUserByEmail).not.toHaveBeenCalled()
  })

  it('bloqueia vinculação automática se e-mail já existe sem verificação (anti pre-account takeover)', async () => {
    const deps = {
      findUserByOauthAccount: vi.fn().mockResolvedValue(null),
      findUserByEmail: vi.fn().mockResolvedValue({ ...baseUser, emailVerifiedAt: null }),
      linkOauthAccount: vi.fn(),
      createOauthUser: vi.fn(),
    }
    await expect(
      resolveGoogleUser({ sub: 'sub-1', email: 'ana@example.com', name: 'Ana Souza' }, 'pt-BR', deps),
    ).rejects.toMatchObject({ code: 'oauth_email_exists' })
    expect(deps.linkOauthAccount).not.toHaveBeenCalled()
  })

  it('vincula automaticamente se a conta existente já tem e-mail verificado', async () => {
    const verifiedUser = { ...baseUser, emailVerifiedAt: new Date() }
    const deps = {
      findUserByOauthAccount: vi.fn().mockResolvedValue(null),
      findUserByEmail: vi.fn().mockResolvedValue(verifiedUser),
      linkOauthAccount: vi.fn().mockResolvedValue(undefined),
      createOauthUser: vi.fn(),
    }
    const user = await resolveGoogleUser(
      { sub: 'sub-1', email: 'ana@example.com', name: 'Ana Souza' },
      'pt-BR',
      deps,
    )
    expect(user).toBe(verifiedUser)
    expect(deps.linkOauthAccount).toHaveBeenCalledWith('u-1', 'google', 'sub-1')
  })

  it('cria novo usuário sem senha quando não há vínculo nem e-mail existente', async () => {
    const created = { ...baseUser, id: 'u-2', passwordHash: null, emailVerifiedAt: new Date() }
    const deps = {
      findUserByOauthAccount: vi.fn().mockResolvedValue(null),
      findUserByEmail: vi.fn().mockResolvedValue(null),
      linkOauthAccount: vi.fn(),
      createOauthUser: vi.fn().mockResolvedValue(created),
    }
    const user = await resolveGoogleUser(
      { sub: 'sub-2', email: 'novo@example.com', name: 'Novo Usuario' },
      'pt-BR',
      deps,
    )
    expect(user).toBe(created)
    expect(deps.createOauthUser).toHaveBeenCalledWith({
      name: 'Novo Usuario',
      email: 'novo@example.com',
      locale: 'pt-BR',
      provider: 'google',
      providerAccountId: 'sub-2',
    })
    expect(GoogleOauthError).toBeDefined()
  })
})
