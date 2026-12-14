/**
 * Grava os nomes dos gêneros de filme do TMDB nos três idiomas (seção 8.5): 3 chamadas no total.
 * Rode no deploy, depois das migrations. Usa DATABASE_URL, VITE_API_ACCESS_TOKEN e TMDB_BASE_URL.
 *
 *   pnpm tmdb:genres
 */
import mysql from 'mysql2/promise'

const LOCALES = ['pt-BR', 'en-US', 'es-ES'] // mesmas constantes de layers/api/server/lib/locale.ts

const url = process.env.DATABASE_URL
const token = process.env.VITE_API_ACCESS_TOKEN
const base = (process.env.TMDB_BASE_URL ?? 'https://api.themoviedb.org/3').replace(/\/$/, '')
if (!url || !token) {
  console.error('Defina DATABASE_URL e VITE_API_ACCESS_TOKEN.')
  process.exit(1)
}

const lists = await Promise.all(LOCALES.map(async (locale) => {
  const res = await fetch(`${base}/genre/movie/list?language=${locale}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error(`TMDB respondeu ${res.status} para ${locale}`)
  const body = await res.json() as { genres: Array<{ id: number, name: string }> }
  return body.genres.map(g => [g.id, locale, g.name.slice(0, 100)] as const)
}))

const rows = lists.flat()
const now = new Date()
const conn = await mysql.createConnection({ uri: url, timezone: 'Z' })
try {
  await conn.query(
    `INSERT INTO genre_translations (genre_id, locale, name, created_at, updated_at) VALUES ?
     ON DUPLICATE KEY UPDATE name = VALUES(name), updated_at = VALUES(updated_at)`,
    [rows.map(([id, locale, name]) => [id, locale, name, now, now])],
  )
  console.log(`${rows.length} nomes de gêneros gravados (${LOCALES.join(', ')}).`)
}
finally {
  await conn.end()
}
