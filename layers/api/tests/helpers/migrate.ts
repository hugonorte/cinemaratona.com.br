import { drizzle } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import mysql from 'mysql2/promise'

export const MIGRATIONS_FOLDER = new URL('../../server/db/migrations', import.meta.url).pathname

/** Apaga TODAS as tabelas do banco indicado. Uso exclusivo em bancos de teste. */
export async function dropAllTables(url: string): Promise<void> {
  if (!/_(test|e2e)\b/.test(new URL(url).pathname)) throw new Error('dropAllTables só em bancos de teste')
  const conn = await mysql.createConnection(url)
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()',
    )
    await conn.query('SET FOREIGN_KEY_CHECKS = 0')
    for (const { t } of rows) await conn.query(`DROP TABLE IF EXISTS \`${t}\``)
    await conn.query('SET FOREIGN_KEY_CHECKS = 1')
  }
  finally {
    await conn.end()
  }
}

export async function applyMigrations(url: string): Promise<void> {
  const conn = await mysql.createConnection({ uri: url, multipleStatements: true })
  try {
    await migrate(drizzle(conn), { migrationsFolder: MIGRATIONS_FOLDER })
  }
  finally {
    await conn.end()
  }
}
