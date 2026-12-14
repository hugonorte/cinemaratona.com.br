/**
 * E2E (seção 11.3), sem pacote auxiliar:
 *  1. prepara o banco de E2E (apaga as tabelas e aplica as migrations);
 *  2. compila o app (pule com --skip-build);
 *  3. sobe o servidor compilado com as variáveis de teste (access token de poucos segundos);
 *  4. espera GET /up?deep=1 responder 200;
 *  5. roda `cypress run` (ou `cypress open` com --open) e encerra o servidor.
 *
 * Requer `docker compose up -d` (MySQL, Redis + proxy REST e mock do TMDB).
 *
 *   pnpm test:e2e                 # tudo
 *   pnpm test:e2e --skip-build    # reaproveita o .output existente
 *   pnpm test:e2e --spec cypress/e2e/api/auth.cy.ts
 *   pnpm test:e2e:cf              # job de portabilidade (Workers)
 */
import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { applyMigrations, dropAllTables } from '../layers/api/tests/helpers/migrate.ts'

const args = process.argv.slice(2)
const open = args.includes('--open')
// --cf: job de portabilidade. Build `cloudflare_module`, servido pelo `wrangler dev` (workerd),
// com o Hyperdrive apontando para o MySQL do Docker; roda só os specs de API.
const cf = args.includes('--cf')
const skipBuild = args.includes('--skip-build')
const specIndex = args.indexOf('--spec')
const spec = specIndex >= 0 ? args[specIndex + 1] : (cf ? 'cypress/e2e/api/**/*.cy.ts' : undefined)

const PORT = process.env.E2E_PORT ?? '3100'
const BASE_URL = `http://localhost:${PORT}`
const ACCESS_TTL = process.env.E2E_ACCESS_TTL_SECONDS ?? '5'
const TMDB_MOCK_URL = process.env.E2E_TMDB_MOCK_URL ?? 'http://127.0.0.1:4010'
const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL

if (!E2E_DATABASE_URL) {
  console.error('Defina E2E_DATABASE_URL no .env (veja .env.example).')
  process.exit(1)
}

function run(cmd: string, cmdArgs: string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { stdio: 'inherit', env })
    child.on('exit', code => resolve(code ?? 1))
  })
}

async function waitForUp(url: string, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    }
    catch {
      // ainda subindo
    }
    await new Promise(r => setTimeout(r, 500))
  }
  throw new Error(`Timeout esperando ${url}`)
}

const mock = await fetch(`${TMDB_MOCK_URL}/__mock/requests`).catch(() => null)
if (!mock?.ok) {
  console.error(`Mock do TMDB indisponível em ${TMDB_MOCK_URL}. Rode \`docker compose up -d\`.`)
  process.exit(1)
}

console.log('▶ Banco de E2E: recriando o schema pelas migrations')
await dropAllTables(E2E_DATABASE_URL)
await applyMigrations(E2E_DATABASE_URL)

if (!skipBuild || !existsSync('.output/server/index.mjs')) {
  console.log(`▶ Compilando o app (${cf ? 'cloudflare_module' : 'node-server'})`)
  const code = await run('pnpm', [cf ? 'build:cf' : 'build'], process.env)
  if (code !== 0) process.exit(code)
}

const redisPrefix = `cr:e2e:${Date.now().toString(36)}:`
const serverEnv: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'test',
  PORT,
  HOST: '127.0.0.1',
  APP_ORIGIN: BASE_URL,
  JWT_ISSUER: BASE_URL,
  DATABASE_URL: E2E_DATABASE_URL,
  TMDB_BASE_URL: TMDB_MOCK_URL,
  VITE_API_ACCESS_TOKEN: 'e2e-tmdb-token',
  VITE_API_KEY: 'e2e-tmdb-key',
  JWT_ACCESS_TTL_SECONDS: ACCESS_TTL,
  REDIS_PREFIX: redisPrefix,
  BCRYPT_COST: '4',
  GRAPHQL_INTROSPECTION: 'false',
  LOG_LEVEL: 'warn',
}

console.log(`▶ Subindo o app compilado em ${BASE_URL}${cf ? ' (wrangler dev / workerd)' : ''}`)
const VAR_KEYS = [
  'NODE_ENV', 'APP_ORIGIN', 'JWT_ISSUER', 'JWT_AUDIENCE', 'JWT_ACCESS_SECRETS', 'JWT_REFRESH_SECRETS',
  'JWT_ACCESS_TTL_SECONDS', 'JWT_REFRESH_TTL_SECONDS', 'DATABASE_URL', 'REDIS_REST_URL', 'REDIS_REST_TOKEN',
  'REDIS_PREFIX', 'TMDB_BASE_URL', 'VITE_API_ACCESS_TOKEN', 'VITE_API_KEY', 'BCRYPT_COST',
  'GRAPHQL_INTROSPECTION', 'LOG_LEVEL', 'LIST_MAX_ITEMS', 'TMDB_NEGATIVE_CACHE_TTL_SECONDS',
]
const server: ChildProcess = cf
  ? spawn('pnpm', [
      'exec', 'wrangler', 'dev', '--config', 'wrangler.jsonc', '--port', PORT, '--ip', '127.0.0.1',
      '--show-interactive-dev-session=false',
      ...VAR_KEYS.filter(k => serverEnv[k]).flatMap(k => ['--var', `${k}:${serverEnv[k]}`]),
    ], {
      stdio: 'inherit',
      env: { ...process.env, CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: E2E_DATABASE_URL, WRANGLER_SEND_METRICS: 'false' },
      detached: true,
    })
  : spawn('node', ['.output/server/index.mjs'], { stdio: 'inherit', env: serverEnv })
const stop = () => {
  if (server.killed) return
  // wrangler sobe subprocessos (workerd): encerra o grupo inteiro.
  if (cf && server.pid) {
    try {
      process.kill(-server.pid, 'SIGTERM')
      return
    }
    catch {}
  }
  server.kill('SIGTERM')
}
process.on('SIGINT', () => {
  stop()
  process.exit(130)
})

let exitCode = 1
try {
  await waitForUp(`${BASE_URL}/up?deep=1`)
  console.log('▶ Cypress')
  exitCode = await run('pnpm', [
    'exec',
    'cypress',
    open ? 'open' : 'run',
    '--e2e',
    ...(open ? [] : ['--browser', 'electron']),
    ...(spec ? ['--spec', spec] : []),
  ], {
    ...process.env,
    CYPRESS_BASE_URL: BASE_URL,
    E2E_DATABASE_URL,
    E2E_TMDB_MOCK_URL: TMDB_MOCK_URL,
    E2E_ACCESS_TTL_SECONDS: ACCESS_TTL,
    E2E_REDIS_PREFIX: redisPrefix,
  })
}
catch (error) {
  console.error(error)
}
finally {
  stop()
}
process.exit(exitCode)
