/** Filme como o frontend o consome (subconjunto do tipo `Movie` do GraphQL). */
export interface MovieGenre {
  id: string
  name: string
}

export interface Movie {
  id: string
  title: string
  overview: string | null
  /** AAAA-MM-DD */
  release_date: string | null
  runtime: number | null
  /** Nota do TMDB, de 0 a 10. */
  vote_average: number | null
  poster_path: string | null
  genres: MovieGenre[]
  /** Onde assistir no Brasil: só quando a consulta pede (ex.: lista "quero ver"). */
  streaming_br?: MovieStreaming | null
}

/** Campos pedidos à API sempre que o frontend lista ou abre um filme. */
export const MOVIE_FIELDS = 'id title overview release_date runtime vote_average poster_path genres { id name }'

export interface CastMember {
  id: string
  name: string
  character: string | null
  profile_path: string | null
}

export interface MovieCredits {
  directors: { id: string, name: string }[]
  cast: CastMember[]
}

export interface StreamingProvider {
  id: string
  name: string
  logo_path: string | null
}

export interface MovieStreaming {
  providers: StreamingProvider[]
}

/** Filme completo da página /movie/{id}. */
export interface MovieDetails extends Movie {
  original_title: string | null
  origin_country: string[]
  backdrop_path: string | null
  /** null quando o TMDB não respondeu (a página segue sem elenco). */
  credits: MovieCredits | null
  /** Onde assistir no Brasil (assinatura); null quando o TMDB nunca respondeu. */
  streaming_br: MovieStreaming | null
}

export const MOVIE_DETAILS_FIELDS = `${MOVIE_FIELDS} original_title origin_country backdrop_path
  credits { directors { id name } cast { id name character profile_path } }
  streaming_br { providers { id name logo_path } }`
