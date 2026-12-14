import bcrypt from 'bcryptjs'
import { defineConfig } from 'cypress'
import mysql from 'mysql2/promise'

/**
 * E2E contra o app COMPILADO (pnpm test:e2e → scripts/run-e2e.ts). As variáveis abaixo são
 * definidas pelo script; o banco é o de E2E e o TMDB é o mock do docker-compose.
 */
const DB_URL = process.env.E2E_DATABASE_URL ?? ''
const TMDB_MOCK_URL = process.env.E2E_TMDB_MOCK_URL ?? 'http://127.0.0.1:4010'

const TABLES = [
  'friend_recommendations', 'friendships', 'reviews', 'movies_to_be_watched', 'user_watched_movies',
  'movie_genres', 'movie_translations', 'genre_translations', 'movies', 'users',
]

async function withDb<T>(fn: (conn: mysql.Connection) => Promise<T>): Promise<T> {
  if (!/_e2e\b/.test(new URL(DB_URL).pathname)) throw new Error('E2E_DATABASE_URL precisa apontar para um banco *_e2e')
  const conn = await mysql.createConnection({ uri: DB_URL, timezone: 'Z', dateStrings: true })
  try {
    return await fn(conn)
  }
  finally {
    await conn.end()
  }
}

/** Apaga as chaves de Redis deste run de E2E (rate limits e sessões), via proxy REST. */
async function resetRedis(): Promise<void> {
  const prefix = process.env.E2E_REDIS_PREFIX
  const url = process.env.REDIS_REST_URL
  if (!prefix || !url || !prefix.startsWith('cr:e2e:')) return
  const call = async (command: unknown[]) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'authorization': `Bearer ${process.env.REDIS_REST_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(command),
    })
    return (await res.json() as { result: unknown }).result
  }
  const keys = await call(['KEYS', `${prefix}*`]) as string[]
  if (keys.length) await call(['DEL', ...keys])
}

async function mock(path: string, body?: unknown) {
  const res = await fetch(`${TMDB_MOCK_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return res.json()
}

export default defineConfig({
  // Notebook comum (testes mobile usam cy.viewport).
  viewportWidth: 1366,
  viewportHeight: 768,
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? 'http://localhost:3100',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 8000,
    expose: {
      accessTtlSeconds: Number(process.env.E2E_ACCESS_TTL_SECONDS ?? 5),
    },
    setupNodeEvents(on) {
      on('task', {
        /** Banco no estado conhecido: tabelas vazias e nomes de gêneros sincronizados do mock. */
        async 'db:reset'() {
          await withDb(async (conn) => {
            await conn.query('SET FOREIGN_KEY_CHECKS = 0')
            for (const t of TABLES) await conn.query(`TRUNCATE TABLE \`${t}\``)
            await conn.query('SET FOREIGN_KEY_CHECKS = 1')
            const now = new Date()
            const rows: unknown[][] = []
            for (const locale of ['pt-BR', 'en-US', 'es-ES']) {
              const res = await fetch(`${TMDB_MOCK_URL}/genre/movie/list?language=${locale}`, { headers: { authorization: 'Bearer e2e' } })
              const { genres } = await res.json() as { genres: Array<{ id: number, name: string }> }
              for (const g of genres) rows.push([g.id, locale, g.name, now, now])
            }
            await conn.query('INSERT INTO genre_translations (genre_id, locale, name, created_at, updated_at) VALUES ?', [rows])
          })
          await mock('/__mock/reset', {})
          await resetRedis()
          return null
        },
        /** Cria um usuário FICTÍCIO direto no banco. */
        async 'db:seed'(user: { id: string, name: string, username?: string, email: string, password: string, locale?: string }) {
          const hash = await bcrypt.hash(user.password, 4)
          const now = new Date()
          // Username padrão: único por usuário (o id é UUID), no formato [a-z0-9-].
          const username = user.username ?? `u-${user.id.slice(-12)}`
          await withDb(conn => conn.query(
            'INSERT INTO users (id, name, username, email, password_hash, locale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [user.id, user.name, username, user.email, hash, user.locale ?? 'pt-BR', now, now],
          ))
          return null
        },
        async 'db:query'({ sql, params }: { sql: string, params?: unknown[] }) {
          return withDb(async (conn) => {
            const [rows] = await conn.query(sql, params ?? [])
            return rows
          })
        },
        'tmdb:reset': () => mock('/__mock/reset', {}),
        'tmdb:requests': () => mock('/__mock/requests'),
        'tmdb:config': (config: { unavailable?: boolean, delayMs?: number }) => mock('/__mock/config', config),
      })
    },
  },
})
