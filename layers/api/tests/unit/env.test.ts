import { describe, expect, it } from 'vitest'
import { parseEnv } from '../../server/lib/env.ts'

const S = 'x'.repeat(32)

function base(): Record<string, string> {
  return {
    APP_ORIGIN: 'http://localhost:3000',
    DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/db',
    REDIS_REST_URL: 'http://127.0.0.1:8079',
    REDIS_REST_TOKEN: 'token',
    JWT_ACCESS_SECRETS: `a1:${S}`,
    JWT_REFRESH_SECRETS: `r1:${S}y`,
    JWT_ISSUER: 'http://localhost:3000',
    JWT_AUDIENCE: 'cinemaratona',
    TMDB_ACCESS_TOKEN: 'tmdb-token',
  }
}

describe('parseEnv', () => {
  it('aplica os padrões da seção 12.1', () => {
    const env = parseEnv(base())
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      DB_POOL_MAX: 5,
      REDIS_PREFIX: 'cr:',
      JWT_ACCESS_TTL_SECONDS: 900,
      JWT_REFRESH_TTL_SECONDS: 2592000,
      BCRYPT_COST: 10,
      LIST_MAX_ITEMS: 200,
      LOG_LEVEL: 'info',
      TMDB_ACCESS_TOKEN: 'tmdb-token',
      TMDB_BASE_URL: 'https://api.themoviedb.org/3',
      TMDB_NEGATIVE_CACHE_TTL_SECONDS: 3600,
    })
  })

  it('introspecção: padrão false em produção e true fora dela', () => {
    expect(parseEnv({ ...base(), NODE_ENV: 'production' }).GRAPHQL_INTROSPECTION).toBe(false)
    expect(parseEnv({ ...base(), NODE_ENV: 'development' }).GRAPHQL_INTROSPECTION).toBe(true)
    expect(parseEnv({ ...base(), NODE_ENV: 'production', GRAPHQL_INTROSPECTION: 'true' }).GRAPHQL_INTROSPECTION).toBe(true)
  })

  it('falha se faltar variável obrigatória, sem expor valores', () => {
    const env = base()
    delete (env as any).DATABASE_URL
    expect(() => parseEnv(env)).toThrow(/DATABASE_URL/)
    try {
      parseEnv({ ...env, JWT_ACCESS_SECRETS: 'k:curto' })
    }
    catch (e) {
      expect(String(e)).not.toContain('tmdb-token')
    }
  })

  it('falha com segredo JWT curto', () => {
    expect(() => parseEnv({ ...base(), JWT_ACCESS_SECRETS: 'k1:curto' })).toThrow(/JWT_ACCESS_SECRETS/)
  })

  it('aceita credenciais opcionais do Google OAuth e rejeita valor vazio', () => {
    const semGoogle = parseEnv(base())
    expect(semGoogle.ID_CLIENTE_OAUTH).toBeUndefined()
    expect(semGoogle.CHAVE_SECRETA_CLIENTE_OAUTH).toBeUndefined()

    const comGoogle = parseEnv({
      ...base(),
      ID_CLIENTE_OAUTH: 'client-id.apps.googleusercontent.com',
      CHAVE_SECRETA_CLIENTE_OAUTH: 'secret-value',
    })
    expect(comGoogle.ID_CLIENTE_OAUTH).toBe('client-id.apps.googleusercontent.com')
    expect(comGoogle.CHAVE_SECRETA_CLIENTE_OAUTH).toBe('secret-value')

    expect(() => parseEnv({ ...base(), ID_CLIENTE_OAUTH: '' })).toThrow(/ID_CLIENTE_OAUTH/)
  })

  it('aceita ORIGIN_VERIFY_SECRET opcional com 32+ caracteres e rejeita valor curto ou vazio', () => {
    expect(parseEnv(base()).ORIGIN_VERIFY_SECRET).toBeUndefined()
    expect(parseEnv({ ...base(), ORIGIN_VERIFY_SECRET: S }).ORIGIN_VERIFY_SECRET).toBe(S)
    expect(() => parseEnv({ ...base(), ORIGIN_VERIFY_SECRET: '' })).toThrow(/ORIGIN_VERIFY_SECRET/)
    expect(() => parseEnv({ ...base(), ORIGIN_VERIFY_SECRET: 'curto' })).toThrow(/ORIGIN_VERIFY_SECRET/)
  })
})
