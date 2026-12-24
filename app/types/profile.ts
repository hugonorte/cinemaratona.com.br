import type { RouteLocationRaw } from 'vue-router'
import type { Movie } from '~/types/movie'

/** Um número do cabeçalho do perfil. */
export interface ProfileStat {
  key: string
  label: string
  value: number
  /** Opcional: leva à seção correspondente. */
  to?: RouteLocationRaw
  /** A seção do número está aberta agora. */
  active?: boolean
}

/** Dono do perfil público (/perfil/{username}). */
export interface ProfileUser {
  id: string
  name: string
  username: string
  following_count: number
  followers_count: number
  followed_by_viewer: boolean
}

/** Visões com ícone ao lado do título do feed. */
export const TAB_VIEWS = ['feed', 'favoritos', 'reviews', 'ranking'] as const
/** Visões abertas pelos números do topo do perfil. */
export const STAT_VIEWS = ['assistidos', 'quero-ver', 'avaliados', 'amigos'] as const
/** Todas as visões da área principal do perfil (valor de ?secao=). */
export const PROFILE_VIEWS = [...TAB_VIEWS, ...STAT_VIEWS] as const
export type ProfileView = (typeof PROFILE_VIEWS)[number]
export type TabView = (typeof TAB_VIEWS)[number]

/** Um usuário numa lista (ex.: quem o dono do perfil segue). */
export interface ProfileFriend {
  id: string
  name: string
  username: string
  followed_by_viewer: boolean
}

/** Uma avaliação (nota, com ou sem texto) na lista "avaliados". */
export interface RatedMovie extends ReviewLikes {
  id: string
  rating: number
  review: string | null
  updated_at: string
  movie: Movie
}

export type ActivityType = 'FAVORITE' | 'WATCHED' | 'TO_WATCH' | 'REVIEW' | 'RATING' | 'FOLLOW' | 'RANKING' | 'REVIEW_LIKE' | 'REVIEW_LIKED' | 'RECOMMENDATION' | 'REC_LIKED'

/** Um item do histórico (feed). */
export interface Activity {
  id: string
  type: ActivityType
  created_at: string
  rating: number | null
  liked?: boolean
  movie: Movie | null
  target_user: { id: string, name: string, username: string } | null
}

/** Curtidas de uma review (na lista de reviews e de avaliados). */
export interface ReviewLikes {
  likes_count: number
  liked_by_viewer: boolean
}

export interface ProfileReview extends ReviewLikes {
  id: string
  rating: number
  review: string
  updated_at: string
  movie: Movie
}

export interface RankedMovie {
  position: number
  /** Nota que o dono do ranking deu ao filme (1–10), se deu. */
  rating: number | null
  movie: Movie
}

/** Página de uma lista paginada (offset + "ver mais"). */
export interface PageResult<T> {
  items: T[]
  hasMore: boolean
}
