import { defineConfig } from 'drizzle-kit'

// `pnpm db:generate` só lê o schema (não precisa de banco). `pnpm db:migrate` usa scripts/db-migrate.ts.
export default defineConfig({
  dialect: 'mysql',
  schema: './layers/api/server/db/schema.ts',
  out: './layers/api/server/db/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
  strict: true,
  verbose: true,
})
