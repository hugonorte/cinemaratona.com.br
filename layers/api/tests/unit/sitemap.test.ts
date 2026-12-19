import { describe, expect, it } from 'vitest'
import { buildSitemapXml, STATIC_SITEMAP_PATHS } from '../../server/lib/sitemap.ts'

describe('buildSitemapXml', () => {
  it('gera XML válido com URLs estáticas nos 3 idiomas e filmes com lastmod', () => {
    const xml = buildSitemapXml('https://cinemaratona.com.br', [
      ...STATIC_SITEMAP_PATHS.map(path => ({ path })),
      { path: '/movie/157336', lastmod: new Date('2026-12-19T12:00:00Z') },
    ])

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/</loc>')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/en-US</loc>')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/es-ES</loc>')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/dica-rapida</loc>')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/filmes</loc>')
    expect(xml).toContain('<loc>https://cinemaratona.com.br/movie/157336</loc>')
    expect(xml).toContain('<lastmod>2026-12-19</lastmod>')
  })

  it('escapa caracteres especiais de XML em URLs com query string', () => {
    const xml = buildSitemapXml('https://cinemaratona.com.br/', [
      { path: '/filmes?list=popular&sort=rating' },
    ])
    expect(xml).toContain('<loc>https://cinemaratona.com.br/filmes?list=popular&amp;sort=rating</loc>')
  })
})
