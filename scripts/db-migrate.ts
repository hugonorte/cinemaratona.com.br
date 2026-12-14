/**
 * Aplica as migrations versionadas do drizzle-kit no banco de DATABASE_URL.
 * Idempotente: reaplicar não falha nem duplica nada.
 *
 *   pnpm db:migrate
 *   DATABASE_URL=mysql://... node scripts/db-migrate.ts
 */
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import mysql from 'mysql2/promise'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Defina DATABASE_URL.')
  process.exit(1)
}

const migrationsFolder = fileURLToPath(new URL('../layers/api/server/db/migrations', import.meta.url))
const conn = await mysql.createConnection({ uri: url, multipleStatements: true, timezone: 'Z' })
try {
  await migrate(drizzle(conn), { migrationsFolder })
  const [rows] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM __drizzle_migrations')
  // Sem imprimir a URL (contém a senha).
  console.log(`Migrations aplicadas em "${new URL(url).pathname.slice(1)}" (${rows[0]!.n} no histórico).`)
}
finally {
  await conn.end()
}
