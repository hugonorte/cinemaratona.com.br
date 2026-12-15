/**
 * Servidor falso do TMDB (somente node:http), usado pelo Vitest (em processo) e pelo E2E (Docker).
 *
 * - Responde `GET /movie/{id}`, `GET /movie/{id}/credits`, `GET /movie/{id}/watch/providers`,
 *   `GET /search/movie`, `GET /discover/movie`, `GET /movie/{popular|top_rated|now_playing}`,
 *   `GET /person/{id}` e `GET /genre/movie/list` com dados FICTÍCIOS.
 * - Registra toda requisição recebida, para os testes provarem quando o TMDB foi ou não chamado.
 * - Rotas de controle (só para testes): `GET /__mock/requests`, `POST /__mock/reset`,
 *   `POST /__mock/config` com `{ "unavailable": boolean, "delayMs": number }`.
 *
 * Este arquivo usa só sintaxe TypeScript "apagável", para rodar direto com `node` (Node 24).
 */
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

export interface MockRequest {
  method: string
  path: string
  query: Record<string, string>
  authorization: string | null
}

export interface MockConfig {
  unavailable: boolean
  delayMs: number
}

interface Translation {
  iso_639_1: string
  iso_3166_1: string
  title?: string
  overview?: string
  tagline?: string
}

interface Poster {
  file_path: string
  iso_639_1: string | null
  vote_average: number
  vote_count: number
}

interface MovieFixture {
  id: number
  title: string
  original_title: string
  original_language: string
  overview: string
  tagline: string
  release_date: string
  runtime: number | null
  vote_average: number
  vote_count: number
  origin_country: string[]
  poster_path: string | null
  backdrop_path: string | null
  genres: number[]
  translations: Translation[]
  posters: Poster[]
}

export const GENRES: Record<string, Array<{ id: number, name: string }>> = {
  'pt-BR': [
    { id: 28, name: 'Ação' },
    { id: 12, name: 'Aventura' },
    { id: 18, name: 'Drama' },
    { id: 35, name: 'Comédia' },
  ],
  'en-US': [
    { id: 28, name: 'Action' },
    { id: 12, name: 'Adventure' },
    { id: 18, name: 'Drama' },
    { id: 35, name: 'Comedy' },
  ],
  'es-ES': [
    { id: 28, name: 'Acción' },
    { id: 12, name: 'Aventura' },
    { id: 18, name: 'Drama' },
    { id: 35, name: 'Comedia' },
  ],
}

const EN_NAMES: Record<number, string> = { 28: 'Action', 12: 'Adventure', 18: 'Drama', 35: 'Comedy' }

/** Filmes fictícios com cenários de tradução conhecidos (ver os testes de movie.service). */
export const MOVIES: Record<number, MovieFixture> = {
  // Completo nos três idiomas, com pôsteres por idioma.
  1001: {
    id: 1001,
    title: 'The Midnight Reel',
    original_title: 'The Midnight Reel',
    original_language: 'en',
    overview: 'A projectionist discovers a reel that changes the past.',
    tagline: 'Every frame rewrites history.',
    release_date: '2021-05-14',
    runtime: 118,
    vote_average: 7.8,
    vote_count: 1200,
    origin_country: ['US'],
    poster_path: '/default-1001.jpg',
    backdrop_path: '/backdrop-1001.jpg',
    genres: [28, 12],
    translations: [
      { iso_639_1: 'en', iso_3166_1: 'US', title: 'The Midnight Reel', overview: 'A projectionist discovers a reel that changes the past.', tagline: 'Every frame rewrites history.' },
      { iso_639_1: 'pt', iso_3166_1: 'BR', title: 'O Rolo da Meia-Noite', overview: 'Um projecionista descobre um rolo que muda o passado.', tagline: 'Cada quadro reescreve a história.' },
      { iso_639_1: 'es', iso_3166_1: 'ES', title: 'La Bobina de Medianoche', overview: 'Un proyeccionista descubre una bobina que cambia el pasado.', tagline: 'Cada fotograma reescribe la historia.' },
    ],
    posters: [
      { file_path: '/pt-low-1001.jpg', iso_639_1: 'pt', vote_average: 5.1, vote_count: 10 },
      { file_path: '/pt-best-1001.jpg', iso_639_1: 'pt', vote_average: 5.6, vote_count: 3 },
      { file_path: '/en-1001.jpg', iso_639_1: 'en', vote_average: 5.4, vote_count: 8 },
      { file_path: '/es-1001.jpg', iso_639_1: 'es', vote_average: 5.2, vote_count: 4 },
      { file_path: '/null-1001.jpg', iso_639_1: null, vote_average: 6.0, vote_count: 20 },
    ],
  },
  // es-ES existe, mas sem sinopse: overview em es-ES cai para a sinopse en-US.
  1002: {
    id: 1002,
    title: 'Silent Harbor',
    original_title: 'Silent Harbor',
    original_language: 'en',
    overview: 'A lighthouse keeper waits for a ship that never arrives.',
    tagline: '',
    release_date: '2019-10-02',
    runtime: 101,
    vote_average: 6.9,
    vote_count: 300,
    origin_country: ['GB'],
    poster_path: '/default-1002.jpg',
    backdrop_path: null,
    genres: [18],
    translations: [
      { iso_639_1: 'pt', iso_3166_1: 'BR', title: 'Porto Silencioso', overview: 'Um faroleiro espera por um navio que nunca chega.', tagline: '' },
      { iso_639_1: 'es', iso_3166_1: 'ES', title: 'Puerto Silencioso', overview: '', tagline: '' },
    ],
    posters: [],
  },
  // Sem es-ES, mas com es-MX: usa es-MX.
  1003: {
    id: 1003,
    title: 'Desert Echoes',
    original_title: 'Desert Echoes',
    original_language: 'en',
    overview: 'Two siblings cross the desert following an old radio signal.',
    tagline: 'Listen closely.',
    release_date: '',
    runtime: null,
    vote_average: 0,
    vote_count: 0,
    origin_country: ['US', 'MX'],
    poster_path: null,
    backdrop_path: null,
    genres: [12, 18],
    translations: [
      { iso_639_1: 'es', iso_3166_1: 'MX', title: 'Ecos del Desierto', overview: 'Dos hermanos cruzan el desierto siguiendo una vieja señal de radio.', tagline: 'Escucha con atención.' },
    ],
    posters: [],
  },
  // Filme brasileiro sem tradução pt-BR: título pt-BR = original_title; sem pôster `pt`.
  1004: {
    id: 1004,
    title: 'The Last Samba',
    original_title: 'O Último Samba',
    original_language: 'pt',
    overview: 'An old musician prepares his final carnival.',
    tagline: '',
    release_date: '2023-02-17',
    runtime: 95,
    vote_average: 8.1,
    vote_count: 45,
    origin_country: ['BR'],
    poster_path: '/default-1004.jpg',
    backdrop_path: '/backdrop-1004.jpg',
    genres: [18, 35],
    translations: [
      { iso_639_1: 'pt', iso_3166_1: 'BR', title: '', overview: '', tagline: '' },
    ],
    posters: [
      { file_path: '/en-1004.jpg', iso_639_1: 'en', vote_average: 5.0, vote_count: 2 },
    ],
  },
}

/** IDs de 2000 a 2999 geram filmes sintéticos completos (para testes de listas). */
function syntheticMovie(id: number): MovieFixture {
  return {
    id,
    title: `Synthetic Movie ${id}`,
    original_title: `Synthetic Movie ${id}`,
    original_language: 'en',
    overview: `Overview ${id}`,
    tagline: '',
    release_date: '2020-01-01',
    runtime: 90,
    vote_average: 5,
    vote_count: 10,
    origin_country: ['US'],
    poster_path: `/default-${id}.jpg`,
    backdrop_path: null,
    genres: [35],
    translations: [
      { iso_639_1: 'pt', iso_3166_1: 'BR', title: `Filme Sintético ${id}`, overview: `Sinopse ${id}` },
      { iso_639_1: 'es', iso_3166_1: 'ES', title: `Película Sintética ${id}`, overview: `Sinopsis ${id}` },
    ],
    posters: [],
  }
}

function findMovie(id: number): MovieFixture | undefined {
  if (MOVIES[id]) return MOVIES[id]
  if (id >= 2000 && id <= 2999) return syntheticMovie(id)
  return undefined
}

/** Créditos fictícios: diretor, um técnico (fora do elenco de atuação) e três atores. */
function creditsFor(m: MovieFixture): Record<string, unknown> {
  return {
    id: m.id,
    cast: [
      { id: m.id * 10 + 3, name: `Atriz Três ${m.id}`, character: 'Coadjuvante', profile_path: null, known_for_department: 'Acting', order: 2 },
      { id: m.id * 10 + 1, name: `Ator Um ${m.id}`, character: 'Protagonista', profile_path: `/actor-${m.id}-1.jpg`, known_for_department: 'Acting', order: 0 },
      { id: m.id * 10 + 2, name: `Atriz Dois ${m.id}`, character: 'Antagonista', profile_path: `/actor-${m.id}-2.jpg`, known_for_department: 'Acting', order: 1 },
      { id: m.id * 10 + 4, name: `Dublê ${m.id}`, character: 'Ele mesmo', profile_path: null, known_for_department: 'Crew', order: 3 },
    ],
    crew: [
      { id: m.id * 10 + 8, name: `Diretora ${m.id}`, job: 'Director' },
      { id: m.id * 10 + 9, name: `Roteirista ${m.id}`, job: 'Screenplay' },
    ],
  }
}

/**
 * Onde assistir (fictício): ID par está na Netflix, no Globoplay e num serviço sem logo local
 * no Brasil (assinatura), além de aluguel; ID ímpar não está em nenhum streaming no Brasil.
 */
function providersFor(m: MovieFixture): Record<string, unknown> {
  if (m.id % 2 === 1) return { id: m.id, results: { US: { link: 'https://example.test/us', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/netflix.jpg', display_priority: 1 }] } } }
  return {
    id: m.id,
    results: {
      BR: {
        link: `https://www.themoviedb.org/movie/${m.id}/watch?locale=BR`,
        flatrate: [
          { provider_id: 307, provider_name: 'Globoplay', logo_path: '/globoplay.jpg', display_priority: 5 },
          { provider_id: 8, provider_name: 'Netflix', logo_path: '/netflix.jpg', display_priority: 1 },
          { provider_id: 167, provider_name: 'Claro video', logo_path: '/claro.jpg', display_priority: 20 },
        ],
        rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/apple.jpg', display_priority: 3 }],
      },
    },
  }
}

/**
 * Busca fictícia: "sint" (sem diferenciar maiúsculas) encontra os filmes sintéticos 2501–2525,
 * 20 por página, com o título no idioma pedido; qualquer outra busca não encontra nada.
 */
const SEARCH_IDS = Array.from({ length: 25 }, (_, i) => 2501 + i)
function searchResponse(query: string, language: string, page: number): Record<string, unknown> {
  const ids = query.toLowerCase().includes('sint') ? SEARCH_IDS : []
  const perPage = 20
  const slice = ids.slice((page - 1) * perPage, page * perPage)
  const lang = language.split('-')[0]
  return {
    page,
    total_pages: Math.ceil(ids.length / perPage),
    total_results: ids.length,
    results: slice.map((id) => {
      const m = syntheticMovie(id)
      const tr = m.translations.find(t => t.iso_639_1 === lang)
      return { id, title: tr?.title ?? m.title, original_title: m.original_title, release_date: m.release_date, poster_path: m.poster_path }
    }),
  }
}

/**
 * Listas prontas: popular = sintéticos 2701–2720, top_rated = 2751–2770, now_playing =
 * 2851–2870 (gênero Comédia), página única.
 */
function homeListResponse(list: string, params: URLSearchParams): Record<string, unknown> {
  const start = list === 'popular' ? 2701 : list === 'now_playing' ? 2851 : 2751
  const lang = (params.get('language') ?? 'en-US').split('-')[0]
  return {
    page: 1,
    total_pages: 1,
    results: Array.from({ length: 20 }, (_, i) => {
      const m = syntheticMovie(start + i)
      const tr = m.translations.find(t => t.iso_639_1 === lang)
      return {
        id: m.id,
        title: tr?.title ?? m.title,
        original_title: m.original_title,
        overview: tr?.overview ?? m.overview,
        release_date: m.release_date,
        poster_path: m.poster_path,
        vote_average: list === 'popular' ? 7.2 : 8.6,
        genre_ids: [35],
      }
    }),
  }
}

/**
 * Descoberta fictícia: Comédia (35) na Netflix (8) encontra 3 filmes sintéticos com nota ≥ 8,
 * da maior para a menor; qualquer outra combinação não encontra nada.
 */
function discoverResponse(params: URLSearchParams): Record<string, unknown> {
  if (!params.has('with_watch_providers')) return relatedResponse(params)
  const hit = params.get('with_genres') === '35' && params.get('with_watch_providers') === '8'
  const lang = (params.get('language') ?? 'en-US').split('-')[0]
  const votes: Array<[number, number]> = hit ? [[2611, 8.7], [2612, 8.4], [2613, 8.1]] : []
  return {
    page: 1,
    total_pages: hit ? 1 : 0,
    total_results: votes.length,
    results: votes.map(([id, vote]) => {
      const m = syntheticMovie(id)
      const tr = m.translations.find(t => t.iso_639_1 === lang)
      return { id, title: tr?.title ?? m.title, original_title: m.original_title, release_date: m.release_date, poster_path: m.poster_path, vote_average: vote }
    }),
  }
}

/**
 * Relacionados fictícios (descoberta sem streaming), pensados para o filme 1001:
 * ator principal (10011) → 1001 (o próprio), 2801, 2802; diretora (10018) → 2802 (repetido), 2803;
 * segunda atriz (10012) → nada; Ação (28) → 2804, 2805, 2806. Esperado: 2801, 2802, 2803, 2804.
 * Qualquer outro filtro não encontra nada.
 */
const RELATED: Record<string, number[]> = {
  'with_cast=10011': [1001, 2801, 2802],
  'with_crew=10018': [2802, 2803],
  'with_cast=10012': [],
  'with_genres=28': [2804, 2805, 2806],
  // Listagem genérica com várias páginas (20 por página).
  'with_genres=99': Array.from({ length: 25 }, (_, i) => 2901 + i),
}
function relatedResponse(params: URLSearchParams): Record<string, unknown> {
  const key = ['with_cast', 'with_crew', 'with_genres'].map(k => (params.has(k) ? `${k}=${params.get(k)}` : null)).find(Boolean)
  const all = (key && RELATED[key]) || []
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const ids = all.slice((page - 1) * 20, page * 20)
  const lang = (params.get('language') ?? 'en-US').split('-')[0]
  return {
    page,
    total_pages: Math.ceil(all.length / 20),
    total_results: all.length,
    results: ids.map((id) => {
      const m = findMovie(id)!
      const tr = m.translations.find(t => t.iso_639_1 === lang)
      return { id, title: tr?.title ?? m.title, original_title: m.original_title, release_date: m.release_date, poster_path: m.poster_path, vote_average: m.vote_average }
    }),
  }
}

/** Pessoas dos créditos fictícios: id = filme × 10 + papel (ver creditsFor). */
function personName(id: number): string | null {
  const movie = findMovie(Math.floor(id / 10))
  if (!movie) return null
  const roles: Record<number, string> = { 1: 'Ator Um', 2: 'Atriz Dois', 3: 'Atriz Três', 4: 'Dublê', 8: 'Diretora', 9: 'Roteirista' }
  return roles[id % 10] ? `${roles[id % 10]} ${movie.id}` : null
}

function toTmdbResponse(m: MovieFixture): Record<string, unknown> {
  return {
    adult: false,
    id: m.id,
    imdb_id: null,
    title: m.title,
    original_title: m.original_title,
    original_language: m.original_language,
    overview: m.overview,
    tagline: m.tagline,
    release_date: m.release_date,
    runtime: m.runtime,
    vote_average: m.vote_average,
    vote_count: m.vote_count,
    origin_country: m.origin_country,
    poster_path: m.poster_path,
    backdrop_path: m.backdrop_path,
    genres: m.genres.map(id => ({ id, name: EN_NAMES[id] ?? `Genre ${id}` })),
    status: 'Released',
    translations: {
      translations: m.translations.map(t => ({
        iso_3166_1: t.iso_3166_1,
        iso_639_1: t.iso_639_1,
        name: t.iso_639_1,
        english_name: t.iso_639_1,
        data: { title: t.title ?? '', overview: t.overview ?? '', tagline: t.tagline ?? '', homepage: '', runtime: 0 },
      })),
    },
    images: {
      backdrops: [],
      logos: [],
      posters: m.posters.map(p => ({ aspect_ratio: 0.667, height: 3000, width: 2000, ...p })),
    },
    credits: creditsFor(m),
    'watch/providers': providersFor(m),
  }
}

/** Resposta de `/movie/{id}` como o TMDB devolveria (para testes unitários do mapeamento). */
export function movieResponse(id: number): Record<string, unknown> | null {
  const movie = findMovie(id)
  return movie ? toTmdbResponse(movie) : null
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = ''
    req.on('data', (chunk) => { data += chunk })
    req.on('end', () => resolve(data))
  })
}

export interface TmdbMock {
  url: string
  server: Server
  requests: MockRequest[]
  config: MockConfig
  /** Quantas requisições chegaram a um caminho (ex.: `/movie/1001`). */
  count: (path: string) => number
  reset: () => void
  close: () => Promise<void>
}

export async function startTmdbMock(port = 0): Promise<TmdbMock> {
  const requests: MockRequest[] = []
  const config: MockConfig = { unavailable: false, delayMs: 0 }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname

    if (path.startsWith('/__mock/')) {
      if (path === '/__mock/requests') return sendJson(res, 200, requests)
      if (path === '/__mock/reset' && req.method === 'POST') {
        requests.length = 0
        config.unavailable = false
        config.delayMs = 0
        return sendJson(res, 200, { ok: true })
      }
      if (path === '/__mock/config' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)) || '{}') as Partial<MockConfig>
        if (typeof body.unavailable === 'boolean') config.unavailable = body.unavailable
        if (typeof body.delayMs === 'number') config.delayMs = body.delayMs
        return sendJson(res, 200, config)
      }
      return sendJson(res, 404, { error: 'unknown mock route' })
    }

    requests.push({
      method: req.method ?? 'GET',
      path,
      query: Object.fromEntries(url.searchParams),
      authorization: req.headers.authorization ? 'present' : null,
    })

    if (config.delayMs > 0) await new Promise(r => setTimeout(r, config.delayMs))

    if (!req.headers.authorization?.startsWith('Bearer ')) {
      return sendJson(res, 401, { status_code: 7, status_message: 'Invalid API key' })
    }
    if (config.unavailable) {
      return sendJson(res, 503, { status_code: 9, status_message: 'Service offline' })
    }

    const providersMatch = /^\/movie\/(\d+)\/watch\/providers$/.exec(path)
    if (providersMatch) {
      const movie = findMovie(Number(providersMatch[1]))
      if (!movie) return sendJson(res, 404, { status_code: 34, status_message: 'Not found' })
      return sendJson(res, 200, providersFor(movie))
    }

    const creditsMatch = /^\/movie\/(\d+)\/credits$/.exec(path)
    if (creditsMatch) {
      const movie = findMovie(Number(creditsMatch[1]))
      if (!movie) return sendJson(res, 404, { status_code: 34, status_message: 'Not found' })
      return sendJson(res, 200, creditsFor(movie))
    }

    const movieMatch = /^\/movie\/(\d+)$/.exec(path)
    if (movieMatch) {
      const movie = findMovie(Number(movieMatch[1]))
      if (!movie) return sendJson(res, 404, { status_code: 34, status_message: 'Not found' })
      return sendJson(res, 200, toTmdbResponse(movie))
    }

    if (path === '/discover/movie') return sendJson(res, 200, discoverResponse(url.searchParams))
    if (path === '/movie/popular' || path === '/movie/top_rated' || path === '/movie/now_playing') {
      return sendJson(res, 200, homeListResponse(path.slice('/movie/'.length), url.searchParams))
    }

    const personMatch = /^\/person\/(\d+)$/.exec(path)
    if (personMatch) {
      const name = personName(Number(personMatch[1]))
      if (!name) return sendJson(res, 404, { status_code: 34, status_message: 'Not found' })
      return sendJson(res, 200, { id: Number(personMatch[1]), name })
    }

    if (path === '/search/movie') {
      const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1)
      return sendJson(res, 200, searchResponse(url.searchParams.get('query') ?? '', url.searchParams.get('language') ?? 'en-US', page))
    }

    if (path === '/genre/movie/list') {
      const language = url.searchParams.get('language') ?? 'en-US'
      return sendJson(res, 200, { genres: GENRES[language] ?? GENRES['en-US'] })
    }

    return sendJson(res, 404, { status_code: 34, status_message: 'Not found' })
  })

  await new Promise<void>(resolve => server.listen(port, '0.0.0.0', resolve))
  const address = server.address() as AddressInfo

  return {
    url: `http://127.0.0.1:${address.port}`,
    server,
    requests,
    config,
    count: (p: string) => requests.filter(r => r.path === p).length,
    reset: () => {
      requests.length = 0
      config.unavailable = false
      config.delayMs = 0
    },
    close: () => new Promise<void>((resolve) => {
      server.closeAllConnections()
      server.close(() => resolve())
    }),
  }
}

// Execução direta: `node tests/mocks/tmdb-server.ts` (Docker e E2E).
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.TMDB_MOCK_PORT ?? 4010)
  startTmdbMock(port).then((mock) => {
    console.log(`TMDB mock ouvindo em ${mock.url}`)
  })
}
