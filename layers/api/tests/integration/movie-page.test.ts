/**
 * Página do filme: créditos (direção e elenco) guardados no MySQL, nota/review do usuário e
 * desmarcar assistido / "quero assistir".
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { TestClient, loggedInClient } from '../helpers/app.ts'
import type { registerUser } from '../helpers/app.ts'
import { count, rows, testDb } from '../helpers/db.ts'
import { useIntegrationLifecycle } from '../helpers/lifecycle.ts'

const { tmdb } = useIntegrationLifecycle()

type Session = { client: TestClient, user: Awaited<ReturnType<typeof registerUser>> }

const CREDITS = 'query($id: ID!) { movie(id: $id) { id title credits { directors { id name } cast { id name character profile_path } } } }'
const movie = (id: number) => ({ i: { movie_id_from_api: String(id) } })

describe('créditos', () => {
  it('filme novo: a mesma chamada ao TMDB traz os créditos (sem chamada extra)', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(CREDITS, { id: '2301' })
    expect(res.body.data.movie.credits).toEqual({
      directors: [{ id: '23018', name: 'Diretora 2301' }],
      // Ordem dos créditos; quem não é de atuação fica de fora.
      cast: [
        { id: '23011', name: 'Ator Um 2301', character: 'Protagonista', profile_path: '/actor-2301-1.jpg' },
        { id: '23012', name: 'Atriz Dois 2301', character: 'Antagonista', profile_path: '/actor-2301-2.jpg' },
        { id: '23013', name: 'Atriz Três 2301', character: 'Coadjuvante', profile_path: null },
      ],
    })
    expect(tmdb().count('/movie/2301')).toBe(1)
    expect(tmdb().count('/movie/2301/credits')).toBe(0)
    expect(tmdb().requests.find(r => r.path === '/movie/2301')?.query.append_to_response).toContain('credits')
  })

  it('filme gravado sem créditos: busca /credits uma vez e grava no MySQL', async () => {
    await new TestClient().gql(CREDITS, { id: '2302' })
    await (await testDb()).query('UPDATE movies SET credits_json = NULL WHERE tmdb_id = 2302')
    tmdb().reset()

    const first = await new TestClient().gql(CREDITS, { id: '2302' })
    expect(first.body.data.movie.credits.cast).toHaveLength(3)
    expect(tmdb().count('/movie/2302/credits')).toBe(1)
    const [stored] = await rows('SELECT credits_json FROM movies WHERE tmdb_id = 2302')
    expect(JSON.parse(stored!.credits_json).directors).toEqual([{ id: 23028, name: 'Diretora 2302' }])

    await new TestClient().gql(CREDITS, { id: '2302' })
    expect(tmdb().count('/movie/2302/credits')).toBe(1)
  })

  it('TMDB fora do ar: o filme vem do MySQL e credits vem null (sem erro)', async () => {
    await new TestClient().gql(CREDITS, { id: '2303' })
    await (await testDb()).query('UPDATE movies SET credits_json = NULL WHERE tmdb_id = 2303')
    tmdb().config.unavailable = true
    try {
      const res = await new TestClient().gql(CREDITS, { id: '2303' })
      expect(res.body.errors).toBeUndefined()
      expect(res.body.data.movie).toMatchObject({ id: '2303', credits: null })
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})

describe('myReview', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  const MY = 'query($m: ID!) { myReview(movie_id: $m) { rating review movie_id } }'

  it('null sem sessão ou sem avaliação; depois traz nota e texto', async () => {
    expect((await new TestClient().gql(MY, { m: '2311' })).body.data.myReview).toBeNull()
    expect((await s.client.gql(MY, { m: '2311' })).body.data.myReview).toBeNull()
    await s.client.gql('mutation($i: CreateReviewInput!) { createReview(input: $i) { id } }', {
      i: { movie_id_from_api: '2311', rating: 8, review: 'Muito bom.' },
    })
    expect((await s.client.gql(MY, { m: '2311' })).body.data.myReview).toEqual({ rating: 8, review: 'Muito bom.', movie_id: '2311' })
  })
})

describe('desmarcar assistido e "quero assistir"', () => {
  let s: Session
  beforeAll(async () => {
    s = await loggedInClient()
  })

  it.each([
    ['markMovieAsWatched', 'unmarkMovieAsWatched', 'user_watched_movies'],
    ['markMovieAsMovieToBeWatched', 'unmarkMovieAsMovieToBeWatched', 'movies_to_be_watched'],
  ])('%s / %s (idempotente, exige sessão)', async (mark, unmark, table) => {
    const m = `mutation($i: GeneralMovieInput!) { ${mark}(input: $i) { movie_id } }`
    const u = `mutation($i: GeneralMovieInput!) { ${unmark}(input: $i) { movie_id } }`
    expect((await new TestClient().gql(u, movie(2321))).status).toBe(401)
    await s.client.gql(m, movie(2321))
    expect(await count(table, 'user_id = ?', [s.user.id])).toBe(1)
    await s.client.gql(u, movie(2321))
    await s.client.gql(u, movie(2321))
    expect(await count(table, 'user_id = ?', [s.user.id])).toBe(0)
  })
})

describe('streamings no Brasil', () => {
  const STREAMING = 'query($id: ID!) { movie(id: $id) { id streaming_br { link providers { id name logo_path } } } }'

  it('filme novo: vêm na mesma chamada ao TMDB, só assinatura do BR, em ordem de destaque', async () => {
    tmdb().reset()
    const res = await new TestClient().gql(STREAMING, { id: '2402' })
    expect(res.body.data.movie.streaming_br).toEqual({
      link: 'https://www.themoviedb.org/movie/2402/watch?locale=BR',
      providers: [
        { id: '8', name: 'Netflix', logo_path: '/netflix.jpg' },
        { id: '307', name: 'Globoplay', logo_path: '/globoplay.jpg' },
        { id: '167', name: 'Claro video', logo_path: '/claro.jpg' },
      ],
    })
    expect(tmdb().count('/movie/2402')).toBe(1)
    expect(tmdb().count('/movie/2402/watch/providers')).toBe(0)
  })

  it('sem streaming no Brasil: lista vazia', async () => {
    const res = await new TestClient().gql(STREAMING, { id: '2403' })
    expect(res.body.data.movie.streaming_br).toEqual({ link: null, providers: [] })
  })

  it('dentro da validade não chama o TMDB; vencido, busca de novo e grava', async () => {
    await new TestClient().gql(STREAMING, { id: '2404' })
    tmdb().reset()
    await new TestClient().gql(STREAMING, { id: '2404' })
    expect(tmdb().count('/movie/2404/watch/providers')).toBe(0)

    await (await testDb()).query("UPDATE movies SET providers_br_fetched_at = '2020-01-01 00:00:00.000' WHERE tmdb_id = 2404")
    const res = await new TestClient().gql(STREAMING, { id: '2404' })
    expect(res.body.data.movie.streaming_br.providers).toHaveLength(3)
    expect(tmdb().count('/movie/2404/watch/providers')).toBe(1)
    const [row] = await rows('SELECT providers_br_fetched_at AS f FROM movies WHERE tmdb_id = 2404')
    expect(new Date(`${row!.f}Z`).getFullYear()).toBeGreaterThan(2020)
  })

  it('vencido e TMDB fora do ar: devolve o que estava gravado; nunca buscado: null', async () => {
    await new TestClient().gql(STREAMING, { id: '2406' })
    await new TestClient().gql(STREAMING, { id: '2408' })
    const db = await testDb()
    await db.query("UPDATE movies SET providers_br_fetched_at = '2020-01-01 00:00:00.000' WHERE tmdb_id = 2406")
    await db.query('UPDATE movies SET providers_br_json = NULL, providers_br_fetched_at = NULL WHERE tmdb_id = 2408')
    tmdb().config.unavailable = true
    try {
      const stale = await new TestClient().gql(STREAMING, { id: '2406' })
      expect(stale.body.data.movie.streaming_br.providers).toHaveLength(3)
      const never = await new TestClient().gql(STREAMING, { id: '2408' })
      expect(never.body.errors).toBeUndefined()
      expect(never.body.data.movie.streaming_br).toBeNull()
    }
    finally {
      tmdb().config.unavailable = false
    }
  })
})
