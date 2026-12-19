/**
 * Construtor puro do `/sitemap.xml` (SEO + AEO). Compatível com Node e Cloudflare Workers.
 */
export interface SitemapEntry {
  path: string
  lastmod?: Date | null
}

/** Rotas estáticas principais nos três idiomas suportados (pt-BR sem prefixo). */
export const STATIC_SITEMAP_PATHS: readonly string[] = [
  '/',
  '/en-US',
  '/es-ES',
  '/dica-rapida',
  '/en-US/dica-rapida',
  '/es-ES/dica-rapida',
  '/filmes',
  '/en-US/filmes',
  '/es-ES/filmes',
  '/filmes?list=popular',
  '/filmes?list=top_rated',
  '/filmes?list=now_playing',
]

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&apos;')
}

export function buildSitemapXml(baseUrl: string, entries: readonly SitemapEntry[]): string {
  const origin = baseUrl.replace(/\/$/, '')
  const urls = entries.map((entry) => {
    const loc = escapeXml(`${origin}${entry.path.startsWith('/') ? entry.path : `/${entry.path}`}`)
    const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod.toISOString().slice(0, 10)}</lastmod>` : ''
    return `  <url><loc>${loc}</loc>${lastmod}</url>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n')
}
