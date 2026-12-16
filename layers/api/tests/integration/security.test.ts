import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDb } from '../../server/db/client.ts'
import { resetEnv } from '../../server/lib/env.ts'
import { HEALTH_CACHE_MS, resetHealthCache } from '../../server/lib/health-cache.ts'
import { uuidv7 } from '../../server/lib/ids.ts'
import { Q, TestClient, registerUser } from '../helpers/app.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

useIntegrationLifecycle()

function withEnv(vars: Record<string, string>): () => void {
  const previous = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]))
  Object.assign(process.env, vars)
  resetEnv()
  return () => {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    resetEnv()
  }
}

describe('graphql-armor (seção 10.1)', () => {
  const nested = (depth: number) => {
    // me (1) → friends (2) → ... → id (depth): o campo folha também conta.
    let q = 'id'
    for (let i = 2; i < depth; i++) q = `friends { ${q} }`
    return `{ me { ${q} } }`
  }

  it('profundidade 8 é aceita e 9 é rejeitada', async () => {
    const ok = await new TestClient().gql(nested(8))
    expect(ok.body.errors?.[0]?.message ?? '').not.toMatch(/depth/i)
    const bad = await new TestClient().gql(nested(9))
    expect(bad.body.errors?.[0]?.message).toMatch(/depth/i)
    expect(bad.body.data).toBeUndefined()
  })

  it('mais de 15 aliases é rejeitado', async () => {
    const aliases = Array.from({ length: 16 }, (_, i) => `a${i}: me { id }`).join(' ')
    const res = await new TestClient().gql(`{ ${aliases} }`)
    expect(res.body.errors?.[0]?.message).toMatch(/alias/i)
  })

  it('mais de 1.000 tokens é rejeitado', async () => {
    const fields = Array.from({ length: 1100 }, () => '__typename').join(' ')
    const res = await new TestClient().gql(`{ ${fields} }`)
    expect(res.body.errors?.[0]?.message).toMatch(/token/i)
  })

  it('corpo acima de 100 KB → 413', async () => {
    const res = await new TestClient().gql(`{ __typename } # ${'x'.repeat(101 * 1024)}`)
    expect(res.status).toBe(413)
  })
})

describe('introspecção (seção 10.1)', () => {
  it('em produção (GRAPHQL_INTROSPECTION=false) é rejeitada', async () => {
    const restore = withEnv({ NODE_ENV: 'production', GRAPHQL_INTROSPECTION: 'false' })
    try {
      const res = await new TestClient().gql('{ __schema { types { name } } }')
      expect(res.body.errors?.[0]?.message).toMatch(/introspection/i)
      expect(res.body.data).toBeUndefined()
    }
    finally {
      restore()
    }
  })

  it('em desenvolvimento é permitida', async () => {
    const res = await new TestClient().gql('{ __schema { queryType { name } } }')
    expect(res.body.data.__schema.queryType.name).toBe('Query')
  })
})

describe('erros mascarados (seção 9.4)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('em produção, erro inesperado vira mensagem genérica com requestId; o real vai para o log', async () => {
    // Banco inacessível: o erro do driver é "inesperado" e não pode vazar para o cliente.
    await closeDb()
    const restore = withEnv({
      NODE_ENV: 'production',
      GRAPHQL_INTROSPECTION: 'false',
      DATABASE_URL: 'mysql://ninguem:x@127.0.0.1:9/inexistente_test',
    })
    const logs: string[] = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => logs.push(line))
    try {
      const res = await new TestClient().gql('query($u: ID!) { TotalEvaluatedMoviesByUser(user_id: $u) { total } }', { u: uuidv7() })
      expect(res.status).toBe(500)
      const err = res.body.errors![0]!
      expect(err.message).toBe('Erro interno. Tente novamente mais tarde.')
      expect(err.extensions).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', requestId: expect.any(String) })
      const body = JSON.stringify(res.body)
      expect(body).not.toMatch(/ECONNREFUSED|127\.0\.0\.1|stack|\.ts:/)
      const line = logs.find(l => l.includes(err.extensions!.requestId))
      expect(line).toMatch(/ECONNREFUSED|connect/)
    }
    finally {
      restore()
      await closeDb()
    }
  })
})

describe('logs (seção 10.3)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('os logs de um login não contêm senha, token, cookie nem e-mail', async () => {
    const restore = withEnv({ LOG_LEVEL: 'debug' })
    const lines: string[] = []
    vi.spyOn(console, 'log').mockImplementation((l: string) => lines.push(String(l)))
    vi.spyOn(console, 'error').mockImplementation((l: string) => lines.push(String(l)))
    try {
      const client = new TestClient()
      const user = await registerUser(client)
      const res = await client.gql(Q.login, { email: user.email, password: user.password })
      await client.gql(Q.login, { email: user.email, password: 'senha-errada-1' })
      const token = res.body.data.login.access_token as string
      const refresh = client.jar.get('cr_rt')!

      expect(lines.some(l => l.includes('"operationName"'))).toBe(true)
      const all = lines.join('\n')
      expect(all).not.toContain(user.password)
      expect(all).not.toContain('senha-errada-1')
      expect(all).not.toContain(user.email)
      expect(all).not.toContain(token)
      expect(all).not.toContain(refresh)
      expect(all.toLowerCase()).not.toContain('cr_at=')
    }
    finally {
      restore()
    }
  })
})

describe('health check /up (seção 10.4)', () => {
  // O deep check guarda o resultado por alguns segundos: cada teste começa sem cache.
  beforeEach(() => resetHealthCache())

  it('GET /up → {"status":"ok"}', async () => {
    const res = await new TestClient().request('/up')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })

  it('GET /up?deep=1 testa MySQL e Redis', async () => {
    const res = await new TestClient().request('/up?deep=1')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok', checks: { mysql: 'ok', redis: 'ok' } })
  })

  it('GET /up?deep=1 responde 503 se o Redis falhar', async () => {
    const restore = withEnv({ REDIS_REST_URL: 'http://127.0.0.1:9' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const res = await new TestClient().request('/up?deep=1')
      expect(res.status).toBe(503)
      expect((await res.json()).checks.redis).toBe('error')
    }
    finally {
      restore()
      vi.restoreAllMocks()
    }
  })

  it('GET /up?deep=1 reaproveita o resultado recente (flood não chega ao MySQL/Redis)', async () => {
    const first = await new TestClient().request('/up?deep=1')
    expect(first.status).toBe(200)
    // Redis "cai" logo depois: dentro da janela, a resposta ainda vem do resultado guardado.
    const restore = withEnv({ REDIS_REST_URL: 'http://127.0.0.1:9' })
    try {
      const second = await new TestClient().request('/up?deep=1')
      expect(second.status).toBe(200)
      expect(await second.json()).toEqual({ status: 'ok', checks: { mysql: 'ok', redis: 'ok' } })
      expect(second.headers.get('cache-control')).toContain('no-store')
    }
    finally {
      restore()
    }
  })

  it('GET /up?deep=1 verifica de novo depois da janela', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const restoreEnv = { fn: () => {} }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect((await new TestClient().request('/up?deep=1')).status).toBe(200)
      restoreEnv.fn = withEnv({ REDIS_REST_URL: 'http://127.0.0.1:9' })
      vi.setSystemTime(Date.now() + HEALTH_CACHE_MS)
      const res = await new TestClient().request('/up?deep=1')
      expect(res.status).toBe(503)
    }
    finally {
      restoreEnv.fn()
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })
})
