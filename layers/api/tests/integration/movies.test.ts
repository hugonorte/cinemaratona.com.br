import { readdirSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { LIMITS, enforceRateLimit } from '../../server/lib/ratelimit.ts'
import { getRedis, rkey } from '../../server/lib/redis.ts'
import { setQueryListener } from '../../server/db/client.ts'
import { TestClient, loggedInClient, registerUser } from '../helpers/app.ts'
import { count, rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

const MOVIE = `query($id: ID!) {
  movie(id: $id) {
    id movie_id_from_api locale translation_fallback title original_title overview tagline
    release_date runtime vote_average vote_count original_language origin_country
    poster poster_path backdrop_path created_at updated_at
    genres { id name }
  }
}`

const anon = (locale?: string, ip?: string) => {
  const client = new TestClient(undefined, ip)
  return (id: number | string, headers: Record<string, string> = {}) =>
    client.gql(MOVIE, { id: String(id) }, { ...(locale ? { 'x-locale': locale } : {}), ...headers })
}

/** Grava os nomes dos gêneros nos três idiomas (equivale ao scripts/sync-tmdb-genres.ts). */
async function seedGenres(): Promise<void> {
  const { syncGenres } = await import('../../server/services/movie.service.ts')
  await syncGenres()
}

beforeEach(() => {
  tmdb().reset()
})

describe('movie(id): regra de negócio central (seção 8)', () => {
  it('primeiro clique (pt-BR): uma requisição ao TMDB e grava os três idiomas', async () => {
    await seedGenres()
    tmdb().reset()
    const res = await anon('pt-BR')(1001)
    expect(res.body.errors).toBeUndefined()
    expect(res.headers.get('content-language')).toBe('pt-BR')

    expect(tmdb().count('/movie/1001')).toBe(1)
    const req = tmdb().requests.find(r => r.path === '/movie/1001')!
    expect(req.query).toMatchObject({
      language: 'en-US',
      append_to_response: 'translations,images,credits,watch/providers',
      include_image_language: 'pt,en,es,null',
    })
    expect(req.authorization).toBe('present')

    expect(await count('movies', 'tmdb_id = 1001')).toBe(1)
    expect(await count('movie_translations', 'tmdb_id = 1001')).toBe(3)
    expect(await count('movie_genres', 'movie_id = 1001')).toBe(2)

    expect(res.body.data.movie).toMatchObject({
      id: '1001',
      movie_id_from_api: '1001',
      locale: 'PT_BR',
      translation_fallback: false,
      title: 'O Rolo da Meia-Noite',
      original_title: 'The Midnight Reel',
      overview: 'Um projecionista descobre um rolo que muda o passado.',
      tagline: 'Cada quadro reescreve a história.',
      release_date: '2021-05-14',
      runtime: 118,
      vote_average: 7.8,
      vote_count: 1200,
      original_language: 'en',
      origin_country: ['US'],
      poster: '/pt-best-1001.jpg',
      poster_path: '/pt-best-1001.jpg',
      backdrop_path: '/backdrop-1001.jpg',
      genres: [{ id: '28', name: 'Ação' }, { id: '12', name: 'Aventura' }],
    })
    expect(res.body.data.movie.created_at).toMatch(/Z$/)
  })

  it('cliques seguintes em en-US e es-ES: zero requisições, cada um no seu idioma', async () => {
    const en = await anon('en-US')(1001)
    const es = await anon('es-ES')(1001)
    expect(tmdb().requests).toHaveLength(0)
    expect(en.body.data.movie).toMatchObject({
      locale: 'EN_US',
      title: 'The Midnight Reel',
      poster_path: '/en-1001.jpg',
      genres: [{ name: 'Action' }, { name: 'Adventure' }],
    })
    expect(es.body.data.movie).toMatchObject({
      locale: 'ES_ES',
      title: 'La Bobina de Medianoche',
      genres: [{ name: 'Acción' }, { name: 'Aventura' }],
    })
    expect(en.headers.get('content-language')).toBe('en-US')
  })

  it('filme já no MySQL no idioma pedido: zero requisições ao TMDB', async () => {
    await anon('pt-BR')(1001)
    expect(tmdb().requests).toHaveLength(0)
  })

  it('fallbacks chegam pela API (es-ES sem sinopse)', async () => {
    const res = await anon('es-ES')(1002)
    expect(res.body.data.movie).toMatchObject({
      title: 'Puerto Silencioso',
      overview: 'A lighthouse keeper waits for a ship that never arrives.',
      translation_fallback: true,
      tagline: null,
      poster_path: '/default-1002.jpg',
      backdrop_path: null,
    })
  })

  it('release_date vazio vira null e campos ausentes também', async () => {
    const res = await anon('es-ES')(1003)
    expect(res.body.data.movie).toMatchObject({ release_date: null, runtime: null, origin_country: ['US', 'MX'] })
    const [row] = await rows('SELECT source_locale FROM movie_translations WHERE tmdb_id = 1003 AND locale = ?', ['es-ES'])
    expect(row!.source_locale).toBe('es-MX')
  })

  it('sem imagens: só /movie/{id} e /genre/movie/list são chamados e nada é escrito em disco', async () => {
    const before = readdirSync(process.cwd()).sort()
    await anon('pt-BR')(1004)
    for (const r of tmdb().requests) expect(r.path).toMatch(/^\/movie\/\d+$|^\/genre\/movie\/list$/)
    expect(readdirSync(process.cwd()).sort()).toEqual(before)
  })
})

describe('idioma da requisição (seção 8.1)', () => {
  it('usuário com locale es-ES recebe es-ES mesmo enviando X-Locale: en-US', async () => {
    const { client } = await loggedInClient({ locale: 'ES_ES' })
    const res = await client.gql(MOVIE, { id: '1001' }, { 'x-locale': 'en-US' })
    expect(res.body.data.movie.locale).toBe('ES_ES')
    expect(res.headers.get('content-language')).toBe('es-ES')
  })

  it('anônimo com X-Locale: en-US recebe en-US', async () => {
    expect((await anon('en-US')(1001)).body.data.movie.locale).toBe('EN_US')
  })

  it('X-Locale: fr-FR é ignorado e vale o Accept-Language', async () => {
    const res = await anon()(1001, { 'x-locale': 'fr-FR', 'accept-language': 'es-ES,es;q=0.9' })
    expect(res.body.data.movie.locale).toBe('ES_ES')
  })

  it('Accept-Language: pt-PT resulta em pt-BR; sem nada, pt-BR', async () => {
    expect((await anon()(1001, { 'accept-language': 'pt-PT' })).body.data.movie.locale).toBe('PT_BR')
    expect((await anon()(1001)).body.data.movie.locale).toBe('PT_BR')
  })

  it('updateMyLocale troca o idioma dos dados a partir da próxima requisição', async () => {
    const { client } = await loggedInClient()
    const upd = await client.gql('mutation { updateMyLocale(locale: EN_US) { id locale } }')
    expect(upd.body.data.updateMyLocale.locale).toBe('EN_US')
    const res = await client.gql(MOVIE, { id: '1001' })
    expect(res.body.data.movie.title).toBe('The Midnight Reel')
  })
})

describe('gêneros (seção 8.5)', () => {
  it('gênero sem nome gravado: busca os nomes nos idiomas faltantes antes de responder', async () => {
    await (await testDb()).query('DELETE FROM genre_translations')
    tmdb().reset()
    const res = await anon('pt-BR')(2001)
    expect(res.body.data.movie.genres).toEqual([{ id: '35', name: 'Comédia' }])
    expect(tmdb().count('/genre/movie/list')).toBe(3)
    expect(await count('genre_translations', 'genre_id = 35')).toBe(3)
  })

  it('syncGenres grava os nomes dos três idiomas com 3 chamadas', async () => {
    tmdb().reset()
    await seedGenres()
    expect(tmdb().count('/genre/movie/list')).toBe(3)
    const names = await rows<{ locale: string, name: string }>('SELECT locale, name FROM genre_translations WHERE genre_id = 28 ORDER BY locale')
    expect(names).toEqual([
      { locale: 'en-US', name: 'Action' },
      { locale: 'es-ES', name: 'Acción' },
      { locale: 'pt-BR', name: 'Ação' },
    ])
  })
})

describe('tradução faltante com filme existente', () => {
  it('uma requisição ao TMDB; só a tradução faltante é gravada e os dados neutros não mudam', async () => {
    await anon('pt-BR')(2002)
    const db = await testDb()
    await db.query('UPDATE movies SET original_title = ?, updated_at = ? WHERE tmdb_id = 2002', ['Marcador', '2020-01-01 00:00:00.000'])
    await db.query(`UPDATE movie_translations SET title = 'Título local' WHERE tmdb_id = 2002 AND locale = 'pt-BR'`)
    await db.query(`DELETE FROM movie_translations WHERE tmdb_id = 2002 AND locale = 'es-ES'`)
    tmdb().reset()

    const res = await anon('es-ES')(2002)
    expect(res.body.data.movie.title).toBe('Película Sintética 2002')
    expect(tmdb().count('/movie/2002')).toBe(1)
    const [movie] = await rows('SELECT original_title, updated_at FROM movies WHERE tmdb_id = 2002')
    expect(movie).toMatchObject({ original_title: 'Marcador', updated_at: '2020-01-01 00:00:00.000' })
    const [pt] = await rows(`SELECT title FROM movie_translations WHERE tmdb_id = 2002 AND locale = 'pt-BR'`)
    expect(pt!.title).toBe('Título local')
    expect(await count('movie_translations', 'tmdb_id = 2002')).toBe(3)
  })
})

describe('concorrência', () => {
  it('10 consultas simultâneas ao mesmo filme ausente, em idiomas variados: 1 requisição e 1 linha', async () => {
    tmdb().config.delayMs = 150
    const locales = ['pt-BR', 'en-US', 'es-ES']
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => anon(locales[i % 3], `192.0.2.${i + 1}`)(2003)))
    for (const r of results) expect(r.body.errors).toBeUndefined()
    expect(tmdb().count('/movie/2003')).toBe(1)
    expect(await count('movies', 'tmdb_id = 2003')).toBe(1)
    expect(await count('movie_translations', 'tmdb_id = 2003')).toBe(3)
    expect(results.map(r => r.body.data.movie.locale)).toContain('ES_ES')
  })
})

describe('erros do TMDB', () => {
  it('filme inexistente (404): NOT_FOUND, nada gravado e cache negativo de 1 hora', async () => {
    const first = await anon('pt-BR')(999001)
    expect(first.status).toBe(404)
    expect(first.body.errors![0]).toMatchObject({ message: 'Filme não encontrado no TMDB.', extensions: { code: 'NOT_FOUND' } })
    expect(await count('movies', 'tmdb_id = 999001')).toBe(0)
    const ttl = await getRedis().ttl(rkey('tmdb', 'missing', 999001))
    expect(ttl).toBeGreaterThan(3500)

    tmdb().reset()
    const again = await anon('en-US')(999001)
    expect(again.body.errors![0]!.extensions!.code).toBe('NOT_FOUND')
    expect(tmdb().requests).toHaveLength(0)
  })

  it('TMDB fora do ar: TMDB_UNAVAILABLE (HTTP 503) e nada gravado', async () => {
    tmdb().config.unavailable = true
    const res = await anon('pt-BR')(2004)
    expect(res.status).toBe(503)
    expect(res.body.errors![0]).toMatchObject({
      message: 'Não foi possível obter os dados do filme agora. Tente novamente.',
      extensions: { code: 'TMDB_UNAVAILABLE' },
    })
    expect(await count('movies', 'tmdb_id = 2004')).toBe(0)
    // Nova tentativa apenas em 5xx: 2 requisições no total.
    expect(tmdb().count('/movie/2004')).toBe(2)
    expect(await getRedis().exists(rkey('tmdb', 'missing', 2004))).toBe(0)
  })

  it.each(['abc', '0', '-5', '1.5'])('id inválido (%s) → BAD_USER_INPUT', async (id) => {
    const res = await anon()(id)
    expect(res.body.errors![0]!.extensions!.code).toBe('BAD_USER_INPUT')
    expect(tmdb().requests).toHaveLength(0)
  })

  it('rate limit de buscas no TMDB por IP: a 61ª busca de filme não gravado é bloqueada', async () => {
    const client = anon('pt-BR', '192.0.2.250')
    for (let i = 0; i < 60; i++) await client(998000 + i) // inexistentes: chamam o TMDB
    const res = await client(998100)
    expect(res.body.errors![0]!.extensions!.code).toBe('RATE_LIMITED')
    // Filme já gravado não conta para o limite.
    const cached = await client(1001)
    expect(cached.body.errors).toBeUndefined()
  })
})

describe('marcações dependem do filme (seção 8.8)', () => {
  it('markMovieAsWatched de filme ausente grava o filme nos três idiomas e depois a marcação', async () => {
    const { client, user } = await loggedInClient()
    const res = await client.gql('mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id user_id } }', { i: { movie_id_from_api: '2005' } })
    expect(res.body.data.markMovieAsWatched).toEqual({ movie_id: '2005', user_id: user.id })
    expect(tmdb().count('/movie/2005')).toBe(1)
    expect(await count('movie_translations', 'tmdb_id = 2005')).toBe(3)
    expect(await count('user_watched_movies', 'user_id = ? AND movie_id = 2005', [user.id])).toBe(1)
  })

  it('filme inexistente → BAD_USER_INPUT "Filme não encontrado no TMDB."', async () => {
    const { client } = await loggedInClient()
    const res = await client.gql('mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }', { i: { movie_id_from_api: '999002' } })
    expect(res.body.errors![0]).toMatchObject({ message: 'Filme não encontrado no TMDB.', extensions: { code: 'BAD_USER_INPUT' } })
  })

  it('TMDB fora do ar → 503 e nenhuma marcação', async () => {
    const { client, user } = await loggedInClient()
    tmdb().config.unavailable = true
    const res = await client.gql('mutation($i: GeneralMovieInput!) { markMovieAsMovieToBeWatched(input: $i) { movie_id } }', { i: { movie_id_from_api: '2006' } })
    expect(res.status).toBe(503)
    expect(await count('movies_to_be_watched', 'user_id = ?', [user.id])).toBe(0)
  })
})

describe('lista de 50 filmes (seção 8.7)', () => {
  it('uma consulta para filmes+traduções, uma para gêneros e zero requisições ao TMDB', async () => {
    const owner = new TestClient(undefined, '192.0.2.77')
    const user = await registerUser(owner)
    await owner.gql('mutation($e: String!, $p: String!) { login(email: $e, password: $p) { access_token } }', { e: user.email, p: user.password })
    for (let i = 0; i < 50; i++) {
      const r = await owner.gql('mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }', { i: { movie_id_from_api: String(2100 + i) } })
      expect(r.body.errors).toBeUndefined()
    }
    tmdb().reset()

    const queries: string[] = []
    setQueryListener(sql => queries.push(sql))
    try {
      const res = await new TestClient().gql(
        `query($u: ID!) { watchedMoviesByUser(user_id: $u) { total movies { id movie_id_from_api title release_date poster genres { name } } } }`,
        { u: user.id },
        { 'x-locale': 'es-ES' },
      )
      expect(res.body.errors).toBeUndefined()
      expect(res.body.data.watchedMoviesByUser.total).toBe(50)
      expect(res.body.data.watchedMoviesByUser.movies).toHaveLength(50)
      expect(res.body.data.watchedMoviesByUser.movies[0].title).toMatch(/^Película Sintética/)
    }
    finally {
      setQueryListener(null)
    }
    expect(tmdb().requests).toHaveLength(0)
    expect(queries.filter(q => q.includes('`movie_translations`'))).toHaveLength(1)
    expect(queries.filter(q => q.includes('`movie_genres`'))).toHaveLength(1)
  })

  // ALTO-2: credits fazia 1 SELECT por filme (até 500 por lista, × aliases) no pool de 5 conexões.
  const creditsQueries = (queries: string[]) =>
    queries.filter(q => /^select .*`credits_json`.* from `movies`/.test(q) && !q.includes('`movie_translations`'))

  async function listWithCredits(count: number, firstId: number, ip: string) {
    const owner = new TestClient(undefined, ip)
    const user = await registerUser(owner)
    await owner.gql('mutation($e: String!, $p: String!) { login(email: $e, password: $p) { access_token } }', { e: user.email, p: user.password })
    for (let i = 0; i < count; i++) {
      const r = await owner.gql('mutation($i: GeneralMovieInput!) { markMovieAsWatched(input: $i) { movie_id } }', { i: { movie_id_from_api: String(firstId + i) } })
      expect(r.body.errors).toBeUndefined()
    }
    return user
  }

  const WATCHED_WITH_CREDITS = `query($u: ID!) {
    watchedMoviesByUser(user_id: $u) { movies { movie_id_from_api credits { directors { id } cast { id name } } } }
  }`

  it('credits da lista inteira: uma consulta ao MySQL e zero requisições ao TMDB', async () => {
    const user = await listWithCredits(20, 2200, '192.0.2.78')
    tmdb().reset()
    const queries: string[] = []
    setQueryListener(sql => queries.push(sql))
    try {
      const res = await new TestClient().gql(WATCHED_WITH_CREDITS, { u: user.id })
      expect(res.body.errors).toBeUndefined()
      const movies = res.body.data.watchedMoviesByUser.movies as Array<{ movie_id_from_api: string, credits: { cast: unknown[] } | null }>
      expect(movies).toHaveLength(20)
      expect(movies.every(m => m.credits !== null && m.credits.cast.length > 0)).toBe(true)
    }
    finally {
      setQueryListener(null)
    }
    expect(tmdb().requests).toHaveLength(0)
    expect(creditsQueries(queries)).toHaveLength(1)
  })

  it('credits na lista: só os filmes sem créditos gravados vão ao TMDB, e são gravados', async () => {
    const user = await listWithCredits(6, 2240, '192.0.2.79')
    await (await testDb()).query('UPDATE movies SET credits_json = NULL WHERE tmdb_id IN (2241, 2243)')
    tmdb().reset()
    const queries: string[] = []
    setQueryListener(sql => queries.push(sql))
    try {
      const res = await new TestClient().gql(WATCHED_WITH_CREDITS, { u: user.id })
      expect(res.body.errors).toBeUndefined()
      const byId = new Map((res.body.data.watchedMoviesByUser.movies as Array<{ movie_id_from_api: string, credits: unknown }>).map(m => [m.movie_id_from_api, m.credits]))
      expect(byId.get('2241')).toMatchObject({ directors: [{ id: '22418' }] })
      expect(byId.get('2243')).toMatchObject({ directors: [{ id: '22438' }] })
    }
    finally {
      setQueryListener(null)
    }
    expect(tmdb().requests.map(r => r.path).sort()).toEqual(['/movie/2241/credits', '/movie/2243/credits'])
    expect(creditsQueries(queries)).toHaveLength(1)
    expect(await count('movies', 'tmdb_id IN (2241, 2243) AND credits_json IS NOT NULL')).toBe(2)
  })

  it('credits na lista com o rate limit do TMDB estourado: null só nos filmes sem créditos, sem erro', async () => {
    const user = await listWithCredits(4, 2260, '192.0.2.80')
    await (await testDb()).query('UPDATE movies SET credits_json = NULL WHERE tmdb_id = 2261')
    const ip = '192.0.2.81'
    for (let i = 0; i < LIMITS.tmdbFetchIp.tokens; i++) await enforceRateLimit('tmdbFetchIp', ip)
    tmdb().reset()
    const res = await new TestClient(undefined, ip).gql(WATCHED_WITH_CREDITS, { u: user.id })
    expect(res.body.errors).toBeUndefined()
    const byId = new Map((res.body.data.watchedMoviesByUser.movies as Array<{ movie_id_from_api: string, credits: unknown }>).map(m => [m.movie_id_from_api, m.credits]))
    expect(byId.get('2261')).toBeNull()
    expect(byId.get('2260')).toMatchObject({ directors: [{ id: '22608' }] })
    expect(tmdb().requests).toHaveLength(0)
  })
})
