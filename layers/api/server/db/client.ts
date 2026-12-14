import { AsyncLocalStorage } from 'node:async_hooks'
import { drizzle } from 'drizzle-orm/mysql2'
import type { MySql2Database } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { getEnv } from '../lib/env.ts'
import * as schema from './schema.ts'

export type Db = MySql2Database<typeof schema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
/** Um `Db` ou uma transação em andamento: os services aceitam os dois. */
export type DbOrTx = Db | Tx

type QueryListener = (sql: string, params: unknown[]) => void
let queryListener: QueryListener | null = null

/** Só para testes: observa as queries SQL executadas (ex.: provar que não há N+1). */
export function setQueryListener(fn: QueryListener | null): void {
  queryListener = fn
}

const logger = {
  logQuery(query: string, params: unknown[]) {
    queryListener?.(query, params)
  },
}

function connectionOptions(uri: string) {
  return { uri, timezone: 'Z', charset: 'utf8mb4' } as const
}

// ─── Fase 1 (Node): um pool por processo ─────────────────────────────────────
let pool: mysql.Pool | null = null
let poolDb: Db | null = null
let poolUrl = ''

function nodeDb(): Db {
  const env = getEnv()
  if (!poolDb || poolUrl !== env.DATABASE_URL) {
    // A hospedagem compartilhada limita conexões por usuário: pool pequeno (DB_POOL_MAX, padrão 5).
    pool = mysql.createPool({ ...connectionOptions(env.DATABASE_URL), connectionLimit: env.DB_POOL_MAX })
    poolDb = drizzle(pool, { schema, mode: 'default', logger })
    poolUrl = env.DATABASE_URL
  }
  return poolDb
}

// ─── Fase 2 (Workers + Hyperdrive): uma conexão por requisição ───────────────
const requestDb = new AsyncLocalStorage<Db>()

interface HyperdriveBinding { connectionString: string }

/** A string do Hyperdrive traz `ssl-mode`, que o mysql2 rejeita; o TLS até a origem é do Hyperdrive. */
export function hyperdriveUri(connectionString: string): string {
  const url = new URL(connectionString)
  url.searchParams.delete('ssl-mode')
  url.searchParams.delete('sslmode')
  return url.toString()
}

/**
 * Executa `fn` com uma conexão própria da requisição quando houver binding HYPERDRIVE
 * (Cloudflare Workers). Em Node, apenas executa `fn` usando o pool.
 */
export async function runWithRequestDb<T>(
  cloudflareEnv: { HYPERDRIVE?: HyperdriveBinding } | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const hyperdrive = cloudflareEnv?.HYPERDRIVE
  if (!hyperdrive || requestDb.getStore()) return fn()
  // Workers não permitem `eval`/`new Function`: disableEval é obrigatório.
  const conn = await mysql.createConnection({ ...connectionOptions(hyperdriveUri(hyperdrive.connectionString)), disableEval: true })
  try {
    return await requestDb.run(drizzle(conn, { schema, mode: 'default', logger }), fn)
  }
  finally {
    await conn.end().catch(() => {})
  }
}

export function getDb(): Db {
  return requestDb.getStore() ?? nodeDb()
}

/** Toda mutation que grava em mais de uma tabela roda aqui dentro (seção 5.3). */
export function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(fn)
}

export async function closeDb(): Promise<void> {
  const p = pool
  pool = null
  poolDb = null
  poolUrl = ''
  await p?.end()
}

/** Código de erro do MySQL (ex.: ER_DUP_ENTRY), procurando também em `cause`. */
export function mysqlErrorCode(error: unknown): string | undefined {
  let current: any = error
  for (let i = 0; i < 4 && current; i++) {
    if (typeof current.code === 'string' && current.code.startsWith('ER_')) return current.code
    current = current.cause
  }
  return undefined
}
