import mysql from 'mysql2/promise'

const TABLES = [
  'tmdb_lists',
  'review_likes',
  'user_rankings',
  'user_activities',
  'user_favorite_movies',
  'friend_recommendations',
  'friendships',
  'reviews',
  'movies_to_be_watched',
  'user_watched_movies',
  'movie_genres',
  'movie_translations',
  'genre_translations',
  'movies',
  'users',
]

let conn: mysql.Connection | null = null

/** Conexão direta ao banco de TESTE, para preparar e verificar dados fora da API. */
export async function testDb(): Promise<mysql.Connection> {
  const url = process.env.DATABASE_URL!
  if (!/_test\b/.test(new URL(url).pathname)) throw new Error('testDb só no banco de teste')
  conn ??= await mysql.createConnection({ uri: url, timezone: 'Z', dateStrings: true })
  return conn
}

export async function truncateAll(): Promise<void> {
  const c = await testDb()
  await c.query('SET FOREIGN_KEY_CHECKS = 0')
  for (const t of TABLES) await c.query(`TRUNCATE TABLE \`${t}\``)
  await c.query('SET FOREIGN_KEY_CHECKS = 1')
}

export async function closeTestDb(): Promise<void> {
  await conn?.end()
  conn = null
}

export async function count(table: string, where = '1=1', params: unknown[] = []): Promise<number> {
  const c = await testDb()
  const [rows] = await c.query<mysql.RowDataPacket[]>(`SELECT COUNT(*) AS n FROM \`${table}\` WHERE ${where}`, params)
  return Number(rows[0]!.n)
}

export async function rows<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const c = await testDb()
  const [r] = await c.query<mysql.RowDataPacket[]>(sql, params)
  return r as T[]
}
