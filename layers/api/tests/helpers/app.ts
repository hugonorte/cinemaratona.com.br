/**
 * App h3 em processo com o MESMO middleware de sessão e as MESMAS rotas que o Nitro monta.
 * Permite testar a API GraphQL (cookies, 401, CSRF, idioma) contra MySQL e Redis reais sem build.
 */
import { createApp, toWebHandler } from 'h3'
import graphqlHandler from '../../server/api/graphql.ts'
import originVerifyMiddleware from '../../server/middleware/00.origin-verify.ts'
import authMiddleware from '../../server/middleware/auth.ts'
import upHandler from '../../server/routes/up.get.ts'

export const ORIGIN = 'http://localhost:3000'

export function createTestHandler(): (req: Request) => Promise<Response> {
  const app = createApp()
  app.use(originVerifyMiddleware)
  app.use(authMiddleware)
  app.use('/api/graphql', graphqlHandler)
  app.use('/up', upHandler)
  return toWebHandler(app)
}

export interface ParsedCookie {
  name: string
  value: string
  attributes: Record<string, string | true>
}

export function parseSetCookie(header: string): ParsedCookie {
  const [pair, ...attrs] = header.split(';').map(s => s.trim())
  const eq = pair!.indexOf('=')
  const attributes: Record<string, string | true> = {}
  for (const attr of attrs) {
    const i = attr.indexOf('=')
    if (i === -1) attributes[attr.toLowerCase()] = true
    else attributes[attr.slice(0, i).toLowerCase()] = attr.slice(i + 1)
  }
  return { name: pair!.slice(0, eq), value: decodeURIComponent(pair!.slice(eq + 1)), attributes }
}

export interface GqlResult<T = any> {
  status: number
  body: { data?: T, errors?: Array<{ message: string, extensions?: Record<string, any> }> }
  headers: Headers
  setCookies: ParsedCookie[]
}

/** Cliente com cookie jar simples (como um navegador na mesma origem). */
export class TestClient {
  jar = new Map<string, string>()
  handler: (req: Request) => Promise<Response>
  ip: string

  constructor(handler = createTestHandler(), ip = `198.51.100.${Math.floor(Math.random() * 250) + 1}`) {
    this.handler = handler
    this.ip = ip
  }

  cookieHeader(): string {
    return [...this.jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; ')
  }

  async request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    if (this.jar.size && !headers.has('cookie')) headers.set('cookie', this.cookieHeader())
    if (!headers.has('cf-connecting-ip')) headers.set('cf-connecting-ip', this.ip)
    const res = await this.handler(new Request(`${ORIGIN}${path}`, { ...init, headers }))
    for (const raw of res.headers.getSetCookie()) {
      const c = parseSetCookie(raw)
      const expired = c.attributes['max-age'] === '0' || c.value === ''
      if (expired) this.jar.delete(c.name)
      else this.jar.set(c.name, c.value)
    }
    return res
  }

  async gql<T = any>(
    query: string,
    variables: Record<string, unknown> = {},
    extraHeaders: Record<string, string> = {},
  ): Promise<GqlResult<T>> {
    const res = await this.request('/api/graphql', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-requested-with': 'cinemaratona',
        ...extraHeaders,
      },
      body: JSON.stringify({ query, variables }),
    })
    const text = await res.text()
    let body: GqlResult<T>['body']
    try {
      body = JSON.parse(text)
    }
    catch {
      body = { errors: [{ message: text }] }
    }
    return {
      status: res.status,
      body,
      headers: res.headers,
      setCookies: res.headers.getSetCookie().map(parseSetCookie),
    }
  }
}

export const Q = {
  createUser: `mutation($input: RegisterInput!) { createUser(input: $input) { id name username email locale created_at updated_at } }`,
  checkUsernameAvailability: `query($username: String!) { checkUsernameAvailability(username: $username) }`,
  login: `mutation($email: String!, $password: String!) { login(email: $email, password: $password) { user { id name email locale } } }`,
  refresh: `mutation { refreshToken { user { id name } } }`,
  logout: `mutation { logout }`,
  me: `query { me { id name email locale } }`,
}

let userSeq = 0

/** Cria um usuário fictício pela API e devolve as credenciais. */
export async function registerUser(
  client: TestClient,
  overrides: Partial<{ name: string, username: string, email: string, password: string, locale: string }> = {},
): Promise<{ id: string, email: string, password: string, name: string, username: string }> {
  userSeq += 1
  const suffix = crypto.randomUUID().slice(0, 6)
  const input = {
    name: overrides.name ?? `Pessoa ${userSeq}`,
    username: overrides.username ?? `pessoa_${userSeq}_${suffix}`,
    email: overrides.email ?? `pessoa${userSeq}.${suffix}@example.test`,
    password: overrides.password ?? 'SenhaSegura123!',
    ...(overrides.locale ? { locale: overrides.locale } : {}),
  }
  const res = await client.gql(Q.createUser, { input })
  if (!res.body.data?.createUser) throw new Error(`createUser falhou: ${JSON.stringify(res.body.errors)}`)
  return {
    id: res.body.data.createUser.id,
    email: input.email,
    password: input.password,
    name: input.name,
    username: res.body.data.createUser.username,
  }
}

/** Cria um usuário e faz login com ele num cliente novo (cookies no jar). */
export async function loggedInClient(
  overrides: Parameters<typeof registerUser>[1] = {},
): Promise<{ client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }> {
  const client = new TestClient()
  const user = await registerUser(client, overrides)
  const res = await client.gql(Q.login, { email: user.email, password: user.password })
  if (!res.body.data?.login) throw new Error(`login falhou: ${JSON.stringify(res.body.errors)}`)
  return { client, user }
}
