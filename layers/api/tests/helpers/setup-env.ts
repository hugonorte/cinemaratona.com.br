/**
 * Ambiente dos testes de integração: lê o .env de desenvolvimento e sobrescreve o que precisa
 * ser isolado (banco de teste, prefixo de Redis exclusivo por arquivo, TMDB sempre falso).
 */
import { existsSync } from 'node:fs'
import { resetEnv } from '../../server/lib/env.ts'

const envFile = new URL('../../../../.env', import.meta.url)
if (existsSync(envFile)) process.loadEnvFile(envFile)

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Defina TEST_DATABASE_URL no .env (veja .env.example).')
}

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  APP_ORIGIN: 'http://localhost:3000',
  JWT_ISSUER: 'http://localhost:3000',
  JWT_AUDIENCE: 'cinemaratona',
  // Prefixo exclusivo: cada arquivo de teste enxerga só as próprias chaves no Redis.
  REDIS_PREFIX: `cr:test:${crypto.randomUUID().slice(0, 8)}:`,
  BCRYPT_COST: '4',
  // Nunca chamar a API real do TMDB nos testes. Cada arquivo sobe o próprio mock e troca a URL.
  TMDB_BASE_URL: 'http://127.0.0.1:9',
  VITE_API_ACCESS_TOKEN: 'test-tmdb-token',
  VITE_API_KEY: 'test-tmdb-key',
  GRAPHQL_INTROSPECTION: 'true',
  LOG_LEVEL: 'error',
})

resetEnv()
