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

  describe('headers de segurança (MÉDIO-1)', () => {
    const SECURITY = {
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
    }

    async function headersOf(path: string, init?: RequestInit) {
      const res = await fetch(path, init)
      return res.headers
    }

    it.each(['/login', '/en-US/login', '/up'])('%s: nosniff, sem iframe, referrer e permissions-policy', async (path) => {
      const h = await headersOf(path)
      for (const [name, value] of Object.entries(SECURITY)) expect(h.get(name), name).toBe(value)
      expect(h.get('permissions-policy')).toMatch(/camera=\(\)/)
      expect(h.get('permissions-policy')).toMatch(/geolocation=\(\)/)
    })

    it('/api/graphql: headers de segurança somados ao no-store da API', async () => {
      const h = await headersOf('/api/graphql', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-requested-with': 'cinemaratona' },
        body: JSON.stringify({ query: '{ __typename }' }),
      })
      for (const [name, value] of Object.entries(SECURITY)) expect(h.get(name), name).toBe(value)
      expect(h.get('cache-control')).toContain('no-store')
    })

    it('CSP em modo enforcing: libera o próprio site, Google Fonts, imagens do TMDB e Cloudflare Insights', async () => {
      const h = await headersOf('/login')
      expect(h.get('content-security-policy-report-only')).toBeNull()
      const csp = h.get('content-security-policy') ?? ''
      const directives = Object.fromEntries(csp.split(';').map(d => d.trim()).filter(Boolean).map((d) => {
        const [name, ...values] = d.split(/\s+/)
        return [name!, values]
      }))
      expect(directives['default-src']).toEqual(["'self'"])
      expect(directives['script-src']).toContain('https://static.cloudflareinsights.com')
      expect(directives['script-src']).toContain('https://challenges.cloudflare.com')
      expect(directives['style-src']).toContain('https://fonts.googleapis.com')
      expect(directives['font-src']).toContain('https://fonts.gstatic.com')
      expect(directives['img-src']).toContain('https://image.tmdb.org')
      expect(directives['connect-src']).toEqual(["'self'", 'https://cloudflareinsights.com', 'https://challenges.cloudflare.com'])
      expect(directives['frame-src']).toEqual(['https://challenges.cloudflare.com'])
      expect(directives['object-src']).toEqual(["'none'"])
      expect(directives['base-uri']).toEqual(["'self'"])
      expect(directives['form-action']).toEqual(["'self'"])
      expect(directives['frame-ancestors']).toEqual(["'none'"])
    })

    it('sem HSTS por enquanto (decisão junto com a Cloudflare)', async () => {
      expect((await headersOf('/login')).get('strict-transport-security')).toBeNull()
    })
  })

  it('o middleware de sessão está ativo: me anônimo → 401', async () => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'cinemaratona' },
      body: JSON.stringify({ query: '{ me { id } }' }),
    })
    expect(res.status).toBe(401)
  })

  it('SSR com i18n: /en-US/login e /es-ES/login (sem logo, título ou subtítulo no card)', async () => {
    const pt = await $fetch<string>('/login')
    expect(pt).toMatch(/data-cy="login-submit"[^>]*>[\s\S]*?Acessar meu perfil[\s\S]*?<\/button>/)

    const en = await $fetch<string>('/en-US/login')
    expect(en).toMatch(/<title[^>]*>Sign in/)
    expect(en).toMatch(/data-cy="login-submit"[^>]*>[\s\S]*?Access my profile[\s\S]*?<\/button>/)
    expect(en).not.toMatch(/login-page__title|login-page__subtitle/)
    const card = en.match(/<div class="login-page__card"[\s\S]*?<\/section>/)?.[0] ?? ''
    expect(card).not.toMatch(/brand-logo/)

    const es = await $fetch<string>('/es-ES/login')
    expect(es).toMatch(/<title[^>]*>Iniciar sesión/)
    expect(es).toMatch(/data-cy="login-submit"[^>]*>[\s\S]*?Acceder a mi perfil[\s\S]*?<\/button>/)
  })

  it('SEO e AEO: títulos otimizados, description dinâmica e noindex em /login', async () => {
    const home = await $fetch<string>('/')
    expect(home).toMatch(/<title[^>]*>Cinemaratona — Rede social de filmes, listas e avaliações<\/title>/)

    const quickTip = await $fetch<string>('/dica-rapida')
    expect(quickTip).toMatch(/<title[^>]*>O que assistir hoje\? Filmes por gênero e streaming — Cinemaratona<\/title>/)
    expect(quickTip).toMatch(/<meta[^>]*name="description"[^>]*content="Não sabe o que assistir hoje\?/)

    const login = await $fetch<string>('/login')
    expect(login).toMatch(/<meta[^>]*name="robots"[^>]*content="noindex, nofollow"/)

    const register = await $fetch<string>('/login?cadastro')
    expect(register).toMatch(/<title[^>]*>Criar conta — Cinemaratona<\/title>/)
    expect(register).toMatch(/<meta[^>]*name="description"[^>]*content="Crie sua conta grátis no Cinemaratona/)

    const catalog = await $fetch<string>('/filmes')
    expect(catalog).toMatch(/<title[^>]*>Catálogo de filmes para assistir — Cinemaratona<\/title>/)
    expect(catalog).toMatch(/<meta[^>]*name="description"[^>]*content="Explore Catálogo de filmes para assistir:/)
  })

  it('SEO e AEO: robots.txt, llms.txt e sitemap.xml respondem 200 com conteúdo esperado', async () => {
    const robots = await fetch('/robots.txt')
    expect(robots.status).toBe(200)
    const robotsText = await robots.text()
    expect(robotsText).toContain('Disallow: /api/')
    expect(robotsText).toContain('Disallow: /login')
    expect(robotsText).toContain('User-agent: OAI-SearchBot')
    expect(robotsText).toContain('Sitemap: https://cinemaratona.com.br/sitemap.xml')

    const llms = await fetch('/llms.txt')
    expect(llms.status).toBe(200)
    const llmsText = await llms.text()
    expect(llmsText).toContain('# Cinemaratona')
    expect(llmsText).toContain('https://cinemaratona.com.br/sitemap.xml')

    const sitemap = await fetch('/sitemap.xml')
    expect(sitemap.status).toBe(200)
    expect(sitemap.headers.get('content-type')).toContain('xml')
    expect(sitemap.headers.get('cache-control')).toContain('max-age=3600')
    const sitemapXml = await sitemap.text()
    expect(sitemapXml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(sitemapXml).toContain('/dica-rapida</loc>')
    expect(sitemapXml).toContain('/filmes</loc>')
  })

  it('Open Graph e Twitter Card: URLs absolutas, dimensões 1200x630, alt e imagens acessíveis', async () => {
    const home = await $fetch<string>('/')
    expect(home).toMatch(/<meta[^>]*property="og:site_name"[^>]*content="Cinemaratona"/)
    expect(home).toMatch(/<meta[^>]*property="og:type"[^>]*content="website"/)
    expect(home).toMatch(/<meta[^>]*property="og:image"[^>]*content="https:\/\/cinemaratona\.com\.br\/images\/og-default\.jpg"/)
    expect(home).toMatch(/<meta[^>]*property="og:image:width"[^>]*content="1200"/)
    expect(home).toMatch(/<meta[^>]*property="og:image:height"[^>]*content="630"/)
    expect(home).toMatch(/<meta[^>]*property="og:image:type"[^>]*content="image\/jpeg"/)
    expect(home).toMatch(/<meta[^>]*property="og:image:alt"[^>]*content="Cinemaratona — Rede social de filmes, listas e avaliações"/)
    expect(home).toMatch(/<meta[^>]*name="twitter:card"[^>]*content="summary_large_image"/)
    expect(home).toMatch(/<meta[^>]*name="twitter:image"[^>]*content="https:\/\/cinemaratona\.com\.br\/images\/og-default\.jpg"/)

    const quickTip = await $fetch<string>('/dica-rapida')
    expect(quickTip).toMatch(/<meta[^>]*property="og:image"[^>]*content="https:\/\/cinemaratona\.com\.br\/images\/og-quick-tip\.jpg"/)
    expect(quickTip).toMatch(/<meta[^>]*name="twitter:image"[^>]*content="https:\/\/cinemaratona\.com\.br\/images\/og-quick-tip\.jpg"/)

    for (const img of ['/images/og-default.jpg', '/images/og-quick-tip.jpg', '/images/og-profile.jpg']) {
      expect((await fetch(img)).status, img).toBe(200)
    }
  })

  it('nenhum arquivo público do build contém TMDB_ACCESS_TOKEN ou TMDB_API_KEY', () => {
    const ctx = useTestContext()
    // O @nuxt/test-utils compila em <buildDir>/output (equivalente ao .output de `pnpm build`).
    const outputDir = ctx.nuxt!.options.nitro.output?.dir ?? join(ctx.nuxt!.options.buildDir, 'output')
    const publicDir = join(outputDir, 'public')
    const envFile = new URL('../../../../.env', import.meta.url)
    const real = parseEnv(readFileSync(envFile, 'utf8'))
    const secrets = [real.TMDB_ACCESS_TOKEN, real.TMDB_API_KEY].filter((v): v is string => Boolean(v && v.length >= 8))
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
