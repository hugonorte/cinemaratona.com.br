import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import { getEnv } from '../../server/lib/env.ts'
import { parseKeyList } from '../../server/lib/jwt.ts'
import { ORIGIN, Q, TestClient, createTestHandler, loggedInClient, registerUser } from '../helpers/app.ts'
import { rows } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

async function expiredAccessToken(userId: string): Promise<string> {
  const env = getEnv()
  const key = parseKeyList(env.JWT_ACCESS_SECRETS)[0]!
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({ typ: 'access' })
    .setProtectedHeader({ alg: 'HS256', kid: key.kid })
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setSubject(userId)
    .setJti(crypto.randomUUID())
    .setIssuedAt(now - 1000)
    .setNotBefore(now - 1000)
    .setExpirationTime(now - 100)
    .sign(key.secret)
}

describe('createUser', () => {
  it('cria usuário com username e e-mail normalizados e locale do idioma da requisição', async () => {
    const client = new TestClient()
    const res = await client.gql(Q.createUser, {
      input: {
        name: '  Ana Teste  ',
        username: '  Ana_Teste99  ',
        email: '  ANA.Teste@Example.TEST ',
        password: 'SenhaSegura123!',
        password_confirmation: 'SenhaSegura123!',
      },
    }, { 'x-locale': 'es-ES' })
    expect(res.body.errors).toBeUndefined()
    const user = res.body.data.createUser
    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/)
    expect(user.name).toBe('Ana Teste')
    expect(user.username).toBe('ana_teste99')
    // Não há login automático: quem pergunta é anônimo, então email/locale vêm null.
    expect(user.email).toBeNull()
    expect(res.setCookies).toHaveLength(0)
    const [row] = await rows('SELECT email, username, locale, password_hash FROM users WHERE id = ?', [user.id])
    expect(row).toMatchObject({ email: 'ana.teste@example.test', username: 'ana_teste99', locale: 'es-ES' })
    expect(row!.password_hash).toMatch(/^\$2[ab]\$/)
    expect(user.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  })

  it('locale explícito vence o idioma da requisição', async () => {
    const client = new TestClient()
    const res = await client.gql(Q.createUser, {
      input: {
        name: 'Bia',
        username: `bia_${Date.now()}`,
        email: `bia.${Date.now()}@example.test`,
        password: 'SenhaSegura123!',
        locale: 'EN_US',
      },
    }, { 'x-locale': 'es-ES' })
    const [row] = await rows('SELECT locale FROM users WHERE id = ?', [res.body.data.createUser.id])
    expect(row!.locale).toBe('en-US')
  })

  it('e-mail já existente → CONFLICT "E-mail já cadastrado."', async () => {
    const client = new TestClient()
    const user = await registerUser(client)
    const res = await client.gql(Q.createUser, {
      input: {
        name: 'Outro',
        username: `outro_${crypto.randomUUID().slice(0, 6)}`,
        email: user.email.toUpperCase(),
        password: 'SenhaSegura123!',
      },
    })
    expect(res.status).toBe(409)
    expect(res.body.errors![0]).toMatchObject({ message: 'E-mail já cadastrado.', extensions: { code: 'CONFLICT' } })
  })

  it('username já existente (case-insensitive) → USERNAME_TAKEN (HTTP 409)', async () => {
    const client = new TestClient()
    const user = await registerUser(client, { username: 'cine_unico' })
    const res = await client.gql(Q.createUser, {
      input: {
        name: 'Outro',
        username: user.username.toUpperCase(),
        email: `outro.${Date.now()}@example.test`,
        password: 'SenhaSegura123!',
      },
    })
    expect(res.status).toBe(409)
    expect(res.body.errors![0]).toMatchObject({
      message: 'Este nome de usuário já existe no banco de dados do site. Escolha outro nome.',
      extensions: { code: 'USERNAME_TAKEN' },
    })
  })

  it.each([
    [{ name: '   ', username: 'valido_1', email: 'x@example.test', password: 'SenhaSegura123!' }, 'nome vazio'],
    [{ name: 'Xavier', username: 'valido_2', email: 'nao-e-email', password: 'SenhaSegura123!' }, 'e-mail inválido'],
    [{ name: 'Xavier', username: 'valido_3', email: 'x2@example.test', password: 'Curta1!' }, 'senha curta'],
    [{ name: 'Xavier', username: 'valido_4', email: 'x2b@example.test', password: 'senha-sem-maiuscula-1!' }, 'senha sem maiúscula'],
    [{ name: 'Xavier', username: 'valido_5', email: 'x2c@example.test', password: 'SenhaSemNumero!' }, 'senha sem número'],
    [{ name: 'Xavier', username: 'valido_6', email: 'x2d@example.test', password: 'SenhaSemEspecial123' }, 'senha sem especial'],
    [{ name: 'Xavier', username: 'valido_7', email: 'x2e@example.test', password: 'SenhaSegura123!', password_confirmation: 'OutraSenha123!' }, 'confirmação diferente'],
    [{ name: 'Xavier', username: 'valido_8', email: 'x3@example.test', password: `A1!${'a'.repeat(70)}` }, 'senha > 72 bytes'],
    [{ name: 'n'.repeat(256), username: 'valido_9', email: 'x4@example.test', password: 'SenhaSegura123!' }, 'nome longo'],
    [{ name: '  Al  ', username: 'valido_10', email: 'x5@example.test', password: 'SenhaSegura123!' }, 'nome com 2 caracteres'],
    [{ name: 'Xavier', username: 'ab', email: 'x6@example.test', password: 'SenhaSegura123!' }, 'username curto'],
    [{ name: 'Xavier', username: '123abc', email: 'x7@example.test', password: 'SenhaSegura123!' }, 'username começa com número'],
    [{ name: 'Xavier', username: 'admin', email: 'x8@example.test', password: 'SenhaSegura123!' }, 'username reservado'],
  ])('validação → BAD_USER_INPUT (%#: %s)', async (input, _label) => {
    const res = await new TestClient().gql(Q.createUser, { input })
    expect(res.status).toBe(400)
    expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'BAD_USER_INPUT' })
  })
})

describe('checkUsernameAvailability', () => {
  it('retorna true para username livre e false para username já cadastrado (case-insensitive)', async () => {
    const client = new TestClient()
    await registerUser(client, { username: 'maratona_top' })

    const free = await client.gql(Q.checkUsernameAvailability, { username: 'maratona_livre' })
    expect(free.status).toBe(200)
    expect(free.body.data.checkUsernameAvailability).toBe(true)

    const taken = await client.gql(Q.checkUsernameAvailability, { username: 'MARATONA_TOP' })
    expect(taken.status).toBe(200)
    expect(taken.body.data.checkUsernameAvailability).toBe(false)
  })

  it('rejeita formato inválido ou username reservado com BAD_USER_INPUT', async () => {
    const client = new TestClient()
    const res = await client.gql(Q.checkUsernameAvailability, { username: 'admin' })
    expect(res.status).toBe(400)
    expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'BAD_USER_INPUT' })
  })
})

describe('createUser: armadilhas anti-bot', () => {
  it.each([
    [{ website: 'https://spam.example', form_elapsed_ms: 8000 }, 'honeypot preenchido'],
    [{ website: '', form_elapsed_ms: 400 }, 'enviado em menos de 2 s'],
  ])('%o → BAD_USER_INPUT e nenhum usuário criado (%s)', async (trap, _caso) => {
    const suffix = crypto.randomUUID().slice(0, 8)
    const email = `bot.${suffix}@example.test`
    const res = await new TestClient().gql(Q.createUser, {
      input: { name: 'Bot', username: `bot_${suffix}`, email, password: 'SenhaSegura123!', ...trap },
    })
    expect(res.status).toBe(400)
    expect(res.body.errors![0]).toMatchObject({
      message: 'Não foi possível concluir o cadastro. Tente novamente.',
      extensions: { code: 'BAD_USER_INPUT' },
    })
    expect(await rows('SELECT id FROM users WHERE email = ?', [email])).toHaveLength(0)
  })

  it('honeypot vazio e tempo humano → cria normalmente', async () => {
    const suffix = crypto.randomUUID().slice(0, 8)
    const res = await new TestClient().gql(Q.createUser, {
      input: { name: 'Pessoa', username: `humana_${suffix}`, email: `humana.${suffix}@example.test`, password: 'SenhaSegura123!', website: '', form_elapsed_ms: 9000 },
    })
    expect(res.body.errors).toBeUndefined()
    expect(res.body.data.createUser.id).toBeTruthy()
  })
})

describe('login (seção 7.7)', () => {
  it('define os dois cookies HttpOnly com os atributos da seção 7.3 e devolve user (sem access_token no corpo)', async () => {
    const client = new TestClient()
    const user = await registerUser(client)
    const res = await client.gql(Q.login, { email: user.email, password: user.password })
    expect(res.status).toBe(200)
    expect(res.body.data.login.user).toMatchObject({ id: user.id, email: user.email, locale: 'PT_BR' })
    expect('access_token' in res.body.data.login).toBe(false)

    const at = res.setCookies.find(c => c.name === 'cr_at')!
    const rt = res.setCookies.find(c => c.name === 'cr_rt')!
    for (const c of [at, rt]) {
      expect(c.attributes.httponly).toBe(true)
      expect(String(c.attributes.samesite).toLowerCase()).toBe('lax')
      expect(c.attributes.path).toBe('/')
      expect(c.attributes.domain).toBeUndefined()
      // Fora de produção: sem Secure e sem prefixo __Host-.
      expect(c.attributes.secure).toBeUndefined()
    }
    expect(at.attributes['max-age']).toBe(String(getEnv().JWT_ACCESS_TTL_SECONDS))
    expect(rt.attributes['max-age']).toBe(String(getEnv().JWT_REFRESH_TTL_SECONDS))
    expect(at.value).toBeTruthy()
  })

  it('AuthPayload não expõe access_token no schema GraphQL', async () => {
    const client = new TestClient()
    const res = await client.gql('mutation($e: String!, $p: String!) { login(email: $e, password: $p) { access_token } }', { e: 'a@b.com', p: 'x' })
    expect(res.body.errors?.[0]?.message).toMatch(/access_token/)
  })

  it('senha errada → HTTP 401 e mensagem exata "Invalid credentials"', async () => {
    const client = new TestClient()
    const user = await registerUser(client)
    const res = await client.gql(Q.login, { email: user.email, password: 'senha-errada-1' })
    expect(res.status).toBe(401)
    expect(res.body.errors![0]).toMatchObject({ message: 'Invalid credentials', extensions: { code: 'UNAUTHENTICATED' } })
    expect(res.setCookies).toHaveLength(0)
  })
})

describe('sessão por cookie e middleware (seção 7.6)', () => {
  it('me com cookie de access válido', async () => {
    const { client, user } = await loggedInClient()
    const res = await client.gql(Q.me)
    expect(res.body.data.me).toMatchObject({ id: user.id, email: user.email })
  })

  it('me sem sessão → HTTP 401 com "Unauthenticated."', async () => {
    const res = await new TestClient().gql(Q.me)
    expect(res.status).toBe(401)
    expect(res.body.errors![0]).toMatchObject({ message: 'Unauthenticated.', extensions: { code: 'UNAUTHENTICATED' } })
  })

  it('access expirado + refresh válido: me funciona e a resposta traz cookies novos', async () => {
    const { client, user } = await loggedInClient()
    const oldRefresh = client.jar.get('cr_rt')
    client.jar.set('cr_at', await expiredAccessToken(user.id))
    const res = await client.gql(Q.me)
    expect(res.status).toBe(200)
    expect(res.body.data.me.id).toBe(user.id)
    const names = res.setCookies.map(c => c.name)
    expect(names).toEqual(expect.arrayContaining(['cr_at', 'cr_rt']))
    expect(client.jar.get('cr_rt')).not.toBe(oldRefresh)
  })

  it('access ausente + refresh válido também renova', async () => {
    const { client, user } = await loggedInClient()
    client.jar.delete('cr_at')
    const res = await client.gql(Q.me)
    expect(res.body.data.me.id).toBe(user.id)
    expect(client.jar.has('cr_at')).toBe(true)
  })

  it('dois cookies inválidos → HTTP 401 e cookies apagados', async () => {
    const client = new TestClient()
    client.jar.set('cr_at', 'invalido')
    client.jar.set('cr_rt', 'invalido')
    const res = await client.gql(Q.me)
    expect(res.status).toBe(401)
    const cleared = res.setCookies.filter(c => c.attributes['max-age'] === '0')
    expect(cleared.map(c => c.name).sort()).toEqual(['cr_at', 'cr_rt'])
  })

  it('refresh token no cookie de access não autentica', async () => {
    const { client } = await loggedInClient()
    const refresh = client.jar.get('cr_rt')!
    const res = await client.gql(Q.me, {}, { cookie: `cr_at=${refresh}` })
    expect(res.status).toBe(401)
  })

  it('Authorization: Bearer autentica sem cookies e sem refresh', async () => {
    const { client, user } = await loggedInClient()
    const access = client.jar.get('cr_at')!
    const bare = new TestClient()
    const ok = await bare.gql(Q.me, {}, { authorization: `Bearer ${access}` })
    expect(ok.body.data.me.id).toBe(user.id)
    expect(ok.setCookies).toHaveLength(0)

    // Bearer inválido NÃO cai para os cookies.
    const bad = await client.gql(Q.me, {}, { authorization: 'Bearer invalido' })
    expect(bad.status).toBe(401)
  })

  it('respostas autenticadas saem com Cache-Control private, no-store', async () => {
    const { client } = await loggedInClient()
    const res = await client.gql(Q.me)
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(res.headers.get('cache-control')).toContain('private')
  })
})

describe('refreshToken (mutation)', () => {
  it('usa o cookie e define cookies novos', async () => {
    const { client, user } = await loggedInClient()
    const res = await client.gql(Q.refresh)
    expect(res.body.data.refreshToken.user.id).toBe(user.id)
    expect(res.setCookies.map(c => c.name)).toEqual(expect.arrayContaining(['cr_at', 'cr_rt']))
  })

  it('não aceita argumento refresh_token no schema GraphQL', async () => {
    const res = await new TestClient().gql('mutation($t: String) { refreshToken(refresh_token: $t) { user { id } } }', { t: 'x' })
    expect(res.body.errors?.[0]?.message).toMatch(/refresh_token/)
  })

  it('sem token → "Refresh token not found"', async () => {
    const res = await new TestClient().gql(Q.refresh)
    expect(res.status).toBe(401)
    expect(res.body.errors![0]).toMatchObject({ message: 'Refresh token not found', extensions: { code: 'UNAUTHENTICATED' } })
  })

  it('token inválido → "Invalid refresh token" e cookies apagados', async () => {
    const { client } = await loggedInClient()
    client.jar.set('cr_rt', 'invalido')
    const res = await client.gql(Q.refresh)
    expect(res.status).toBe(401)
    expect(res.body.errors![0]!.message).toBe('Invalid refresh token')
    expect(res.setCookies.filter(c => c.attributes['max-age'] === '0').length).toBe(2)
  })
})

describe('logout', () => {
  it('apaga os cookies, retorna true e o refresh antigo deixa de funcionar', async () => {
    const { client } = await loggedInClient()
    const refresh = client.jar.get('cr_rt')!
    const res = await client.gql(Q.logout)
    expect(res.body.data.logout).toBe(true)
    expect(client.jar.size).toBe(0)
    const bare = new TestClient()
    bare.jar.set('cr_rt', refresh)
    const again = await bare.gql(Q.refresh)
    expect(again.status).toBe(401)
  })

  it('sem sessão também retorna true', async () => {
    const res = await new TestClient().gql(Q.logout)
    expect(res.body.data.logout).toBe(true)
  })
})

describe('CSRF e origem (seção 7.4)', () => {
  it('POST sem o header anti-CSRF é rejeitado', async () => {
    const handler = createTestHandler()
    const res = await handler(new Request(`${ORIGIN}/api/graphql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '{ __typename }' }),
    }))
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(res.status).toBeLessThan(500)
  })

  it('Origin de outro site → 403', async () => {
    const res = await new TestClient().gql('{ __typename }', {}, { origin: 'https://evil.example' })
    expect(res.status).toBe(403)
    expect(res.body.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
  })

  it('Origin da própria aplicação é aceito', async () => {
    const res = await new TestClient().gql('{ __typename }', {}, { origin: ORIGIN })
    expect(res.status).toBe(200)
  })

  it('mutation por GET é recusada', async () => {
    const client = new TestClient()
    const res = await client.request(`/api/graphql?query=${encodeURIComponent('mutation { logout }')}`, {
      headers: { 'x-requested-with': 'cinemaratona' },
    })
    expect(res.status).toBe(405)
  })

  it('sem headers de CORS', async () => {
    const res = await new TestClient().gql('{ __typename }', {}, { origin: ORIGIN })
    for (const [k] of res.headers) expect(k.startsWith('access-control-')).toBe(false)
  })
})

describe('rate limit de createUser', () => {
  it('6ª criação por IP em uma hora → RATE_LIMITED', async () => {
    const client = new TestClient(undefined, '192.0.2.200')
    for (let i = 0; i < 5; i++) await registerUser(client)
    const res = await client.gql(Q.createUser, {
      input: {
        name: 'Xavier',
        username: `xavier_${crypto.randomUUID().slice(0, 6)}`,
        email: `rl.${Date.now()}@example.test`,
        password: 'SenhaSegura123!',
      },
    })
    expect(res.status).toBe(429)
    expect(res.body.errors![0]!.extensions).toMatchObject({ code: 'RATE_LIMITED' })
  })
})
