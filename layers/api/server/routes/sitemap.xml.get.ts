/**
 * Sitemap XML dinâmico (`GET /sitemap.xml`): inclui as páginas estáticas nos 3 idiomas e os
 * filmes já cadastrados no MySQL (até 5.000), com cache em memória de 1h para proteger o pool.
 */
import { desc } from 'drizzle-orm'
import { defineEventHandler, setResponseHeader } from 'h3'
import { getDb, runWithRequestDb } from '../db/client.ts'
import { movies } from '../db/schema.ts'
import { getEnv } from '../lib/env.ts'
import { createHealthCache } from '../lib/health-cache.ts'
import { getLogger } from '../lib/log.ts'
import { buildSitemapXml, STATIC_SITEMAP_PATHS } from '../lib/sitemap.ts'
import type { SitemapEntry } from '../lib/sitemap.ts'

const SITEMAP_CACHE_MS = 60 * 60 * 1000
const SITEMAP_MOVIE_LIMIT = 5000

const sitemapCache = createHealthCache<string>(SITEMAP_CACHE_MS)

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'public, max-age=3600, s-maxage=3600')

  const cfEnv = event.context.cloudflare?.env
  return sitemapCache.get(() => runWithRequestDb(cfEnv, async () => {
    const entries: SitemapEntry[] = STATIC_SITEMAP_PATHS.map(path => ({ path }))
    try {
      const rows = await getDb()
        .select({ tmdbId: movies.tmdbId, updatedAt: movies.updatedAt })
        .from(movies)
        .orderBy(desc(movies.updatedAt))
        .limit(SITEMAP_MOVIE_LIMIT)
      for (const row of rows) {
        entries.push({ path: `/movie/${row.tmdbId}`, lastmod: row.updatedAt })
      }
    }
    catch (error) {
      getLogger().error('sitemap_movies_failed', { error })
    }
    return buildSitemapXml(getEnv().APP_ORIGIN, entries)
  }), { coalesce: !cfEnv })
})
