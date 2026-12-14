/**
 * Executado uma vez antes da suíte de integração: recria o schema do banco de TESTE a partir das
 * migrations do drizzle-kit e confere que MySQL, Redis (proxy REST) estão no ar.
 */
import { existsSync } from 'node:fs'
import { applyMigrations, dropAllTables } from './migrate.ts'

export default async function globalSetup(): Promise<void> {
  const envFile = new URL('../../../../.env', import.meta.url)
  if (existsSync(envFile)) process.loadEnvFile(envFile)
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Defina TEST_DATABASE_URL no .env. Suba os serviços com `docker compose up -d`.')
  if (!/_test\b/.test(new URL(url).pathname)) {
    throw new Error('TEST_DATABASE_URL precisa apontar para um banco *_test (os testes apagam os dados).')
  }
  await dropAllTables(url)
  await applyMigrations(url)

  const res = await fetch(process.env.REDIS_REST_URL!, {
    method: 'POST',
    headers: { 'authorization': `Bearer ${process.env.REDIS_REST_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(['PING']),
  }).catch(() => null)
  if (!res?.ok) throw new Error('Redis REST indisponível. Suba os serviços com `docker compose up -d`.')
}
