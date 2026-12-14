/**
 * App Nuxt COMPILADO, servido pelo @nuxt/test-utils: confirma que a camada layers/api está
 * montada no Nitro (rotas, middleware, routeRules) e que nenhuma credencial do TMDB vaza para
 * os arquivos públicos do build (seção 0.8).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { $fetch, fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

const rootDir = fileURLToPath(new URL('../../../../', import.meta.url))

await setup({
  rootDir,
  server: true,
  build: true,
  browser: false,
  setupTimeout: 600_000,
})

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

describe('app Nuxt compilado', () => {
  it('GET /up → 200 {"status":"ok"}', async () => {
    expect(await $fetch('/up')).toEqual({ status: 'ok' })
  })

  it('/api/graphql responde pelo Nitro com no-store e Content-Language', async () => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'cinemaratona', 'x-locale': 'es-ES' },
      body: JSON.stringify({ query: '{ __typename }' }),
    })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: { __typename: 'Query' } })
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(res.headers.get('content-language')).toBe('es-ES')
  })

  it('o middleware de sessão está ativo: me anônimo → 401', async () => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'cinemaratona' },
      body: JSON.stringify({ query: '{ me { id } }' }),
    })
    expect(res.status).toBe(401)
  })

  it('SSR com i18n: /en-US/login e /es-ES/login', async () => {
    // O <h1> tem classe BEM e o atributo data-v do scoped: compara só o texto.
    expect(await $fetch<string>('/en-US/login')).toMatch(/<h1[^>]*>Sign in<\/h1>/)
    expect(await $fetch<string>('/es-ES/login')).toMatch(/<h1[^>]*>Iniciar sesión<\/h1>/)
  })

  it('nenhum arquivo público do build contém VITE_API_ACCESS_TOKEN ou VITE_API_KEY', () => {
    const ctx = useTestContext()
    // O @nuxt/test-utils compila em <buildDir>/output (equivalente ao .output de `pnpm build`).
    const outputDir = ctx.nuxt!.options.nitro.output?.dir ?? join(ctx.nuxt!.options.buildDir, 'output')
    const publicDir = join(outputDir, 'public')
    const envFile = new URL('../../../../.env', import.meta.url)
    const real = parseEnv(readFileSync(envFile, 'utf8'))
    const secrets = [real.VITE_API_ACCESS_TOKEN, real.VITE_API_KEY].filter((v): v is string => Boolean(v && v.length >= 8))
    expect(secrets.length, 'as duas chaves precisam existir no .env para o teste ser útil').toBe(2)

    const files = filesUnder(publicDir)
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const content = readFileSync(file, 'latin1')
      for (const secret of secrets) {
        expect(content.includes(secret), `credencial do TMDB encontrada em ${file}`).toBe(false)
      }
    }
  })
})
