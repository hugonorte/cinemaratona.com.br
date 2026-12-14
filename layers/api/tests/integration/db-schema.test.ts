import mysql from 'mysql2/promise'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { applyMigrations, dropAllTables } from '../helpers/migrate.ts'
import { uuidv7 } from '../../server/lib/ids.ts'

const url = process.env.TEST_DATABASE_URL!
let conn: mysql.Connection

const now = '2026-12-12 12:00:00.000'

async function insertUser(id = uuidv7()): Promise<string> {
  await conn.query(
    'INSERT INTO users (id, name, username, email, password_hash, locale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, 'Pessoa Teste', `u-${id}`.slice(0, 30), `${id}@example.test`, 'hash', 'pt-BR', now, now],
  )
  return id
}

async function insertMovie(tmdbId: number): Promise<void> {
  await conn.query(
    `INSERT INTO movies (tmdb_id, original_title, origin_country_json, tmdb_payload, fetched_at, created_at, updated_at)
     VALUES (?, 'Filme', '[]', '{}', ?, ?, ?)`,
    [tmdbId, now, now, now],
  )
}

beforeAll(async () => {
  await dropAllTables(url)
  await applyMigrations(url)
  conn = await mysql.createConnection(url)
})
afterAll(async () => {
  await conn?.end()
})

describe('migrations', () => {

  it('criam todas as tabelas do modelo (seção 5.2)', async () => {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY t',
    )
    const tables = rows.map(r => r.t)
    for (const t of [
      'users', 'movies', 'movie_translations', 'movie_genres', 'genre_translations',
      'user_watched_movies', 'movies_to_be_watched', 'reviews', 'friendships', 'friend_recommendations',
      'user_favorite_movies', 'user_activities', 'user_rankings', 'review_likes', 'tmdb_lists',
    ]) expect(tables).toContain(t)
    // Tabelas que NÃO são reconstruídas (seção 1.4).
    for (const t of ['cache', 'refresh_tokens', 'friend_invites', 'connections', 'sessions', 'jobs']) {
      expect(tables).not.toContain(t)
    }
  })

  it('reaplicar não falha nem duplica nada', async () => {
    const [before] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM __drizzle_migrations')
    await expect(applyMigrations(url)).resolves.toBeUndefined()
    const [after] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM __drizzle_migrations')
    expect(after[0]!.n).toBe(before[0]!.n)
  })

  it('IDs em CHAR(36) ascii_bin e textos em utf8mb4_unicode_ci (seção 5.1)', async () => {
    const [cols] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT table_name AS t, column_name AS c, column_type AS type, collation_name AS coll
       FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations' AND collation_name IS NOT NULL`,
    )
    const ids = cols.filter(c => ['id', 'user_id', 'friend_id', 'recommended_user_id', 'target_user_id', 'review_id'].includes(c.c))
    expect(ids.length).toBeGreaterThan(0)
    for (const c of ids) {
      expect(c.type, `${c.t}.${c.c}`).toBe('char(36)')
      expect(c.coll, `${c.t}.${c.c}`).toBe('ascii_bin')
    }
    for (const c of cols.filter(c => !ids.includes(c))) {
      expect(c.coll, `${c.t}.${c.c}`).toBe('utf8mb4_unicode_ci')
    }
  })

  it('sem AUTO_INCREMENT, ENUM, triggers ou views', async () => {
    const [ai] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS n FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations'
         AND (extra LIKE '%auto_increment%' OR data_type = 'enum')`,
    )
    expect(ai[0]!.n).toBe(0)
    const [trg] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM information_schema.triggers WHERE trigger_schema = DATABASE()')
    expect(trg[0]!.n).toBe(0)
    const [views] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM information_schema.views WHERE table_schema = DATABASE()')
    expect(views[0]!.n).toBe(0)
  })

  it('timestamps em DATETIME(3)', async () => {
    const [cols] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT table_name AS t, column_name AS c, column_type AS type FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations' AND column_name IN ('created_at', 'updated_at', 'fetched_at', 'email_verified_at')`,
    )
    expect(cols.length).toBeGreaterThan(10)
    for (const c of cols) expect(c.type, `${c.t}.${c.c}`).toBe('datetime(3)')
  })
})

describe('restrições do modelo', () => {
  it('users.email é UNIQUE', async () => {
    const id = await insertUser()
    await expect(conn.query(
      'INSERT INTO users (id, name, username, email, password_hash, locale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [uuidv7(), 'Outra', `outra-${id}`.slice(0, 30), `${id}@example.test`, 'hash', 'pt-BR', now, now],
    )).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
  })

  it('users.locale tem padrão pt-BR', async () => {
    const id = uuidv7()
    await conn.query(
      'INSERT INTO users (id, name, username, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, 'Sem Locale', `sl-${id}`.slice(0, 30), `${id}@example.test`, 'hash', now, now],
    )
    const [rows] = await conn.query<mysql.RowDataPacket[]>('SELECT locale FROM users WHERE id = ?', [id])
    expect(rows[0]!.locale).toBe('pt-BR')
  })

  it('PKs compostas impedem marcações duplicadas (assistidos e "quero assistir")', async () => {
    const user = await insertUser()
    await insertMovie(501)
    for (const table of ['user_watched_movies', 'movies_to_be_watched']) {
      const sql = `INSERT INTO ${table} (user_id, movie_id, created_at, updated_at) VALUES (?, 501, ?, ?)`
      await conn.query(sql, [user, now, now])
      await expect(conn.query(sql, [user, now, now])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
      const [rows] = await conn.query<mysql.RowDataPacket[]>(`SELECT visibility FROM ${table} WHERE user_id = ?`, [user])
      expect(rows[0]!.visibility).toBe('public')
    }
  })

  it('reviews: UNIQUE (user_id, movie_id)', async () => {
    const user = await insertUser()
    await insertMovie(502)
    const sql = 'INSERT INTO reviews (id, user_id, movie_id, rating, created_at, updated_at) VALUES (?, ?, 502, 4, ?, ?)'
    await conn.query(sql, [uuidv7(), user, now, now])
    await expect(conn.query(sql, [uuidv7(), user, now, now])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
  })

  it('movie_translations: PK (tmdb_id, locale); movie_genres: PK (movie_id, genre_id)', async () => {
    await insertMovie(503)
    const tr = `INSERT INTO movie_translations (tmdb_id, locale, title, source_locale, fetched_at, created_at, updated_at)
                VALUES (503, 'pt-BR', 'Título', 'pt-BR', ?, ?, ?)`
    await conn.query(tr, [now, now, now])
    await expect(conn.query(tr, [now, now, now])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
    const g = 'INSERT INTO movie_genres (movie_id, genre_id, position) VALUES (503, 28, 0)'
    await conn.query(g)
    await expect(conn.query(g)).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
  })

  it('friendships e friend_recommendations: UNIQUE no par', async () => {
    const a = await insertUser()
    const b = await insertUser()
    const f = 'INSERT INTO friendships (id, user_id, friend_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    await conn.query(f, [uuidv7(), a, b, now, now])
    await expect(conn.query(f, [uuidv7(), a, b, now, now])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
    const r = 'INSERT INTO friend_recommendations (id, user_id, recommended_user_id, reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    await conn.query(r, [uuidv7(), a, b, 'gosto parecido', now, now])
    await expect(conn.query(r, [uuidv7(), a, b, 'x', now, now])).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
  })

  it('apagar um usuário remove em cascata suas marcações, reviews e amizades', async () => {
    const user = await insertUser()
    const other = await insertUser()
    await insertMovie(504)
    await conn.query('INSERT INTO user_watched_movies (user_id, movie_id, created_at, updated_at) VALUES (?, 504, ?, ?)', [user, now, now])
    await conn.query('INSERT INTO movies_to_be_watched (user_id, movie_id, created_at, updated_at) VALUES (?, 504, ?, ?)', [user, now, now])
    await conn.query('INSERT INTO reviews (id, user_id, movie_id, rating, created_at, updated_at) VALUES (?, ?, 504, 5, ?, ?)', [uuidv7(), user, now, now])
    await conn.query('INSERT INTO friendships (id, user_id, friend_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [uuidv7(), other, user, now, now])

    await conn.query('DELETE FROM users WHERE id = ?', [user])

    for (const [table, col] of [
      ['user_watched_movies', 'user_id'],
      ['movies_to_be_watched', 'user_id'],
      ['reviews', 'user_id'],
      ['friendships', 'friend_id'],
    ] as const) {
      const [rows] = await conn.query<mysql.RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = ?`, [user])
      expect(rows[0]!.n, table).toBe(0)
    }
    // O filme continua (é catálogo compartilhado).
    const [m] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM movies WHERE tmdb_id = 504')
    expect(m[0]!.n).toBe(1)
  })

  it('apagar um filme remove traduções e gêneros em cascata', async () => {
    await insertMovie(505)
    await conn.query(`INSERT INTO movie_translations (tmdb_id, locale, title, source_locale, fetched_at, created_at, updated_at)
                      VALUES (505, 'en-US', 'T', 'en-US', ?, ?, ?)`, [now, now, now])
    await conn.query('INSERT INTO movie_genres (movie_id, genre_id, position) VALUES (505, 18, 0)')
    await conn.query('DELETE FROM movies WHERE tmdb_id = 505')
    const [t] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM movie_translations WHERE tmdb_id = 505')
    const [g] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS n FROM movie_genres WHERE movie_id = 505')
    expect(t[0]!.n).toBe(0)
    expect(g[0]!.n).toBe(0)
  })

  it('marcação exige o filme gravado (chave estrangeira)', async () => {
    const user = await insertUser()
    await expect(conn.query(
      'INSERT INTO user_watched_movies (user_id, movie_id, created_at, updated_at) VALUES (?, 999999, ?, ?)',
      [user, now, now],
    )).rejects.toMatchObject({ code: 'ER_NO_REFERENCED_ROW_2' })
  })
})
