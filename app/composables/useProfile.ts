import type { Ref } from 'vue'
import { MOVIE_FIELDS } from '~/types/movie'
import type { Activity, PageResult, ProfileFriend, ProfileReview, ProfileUser, RatedMovie } from '~/types/profile'
import type { Movie } from '~/types/movie'

/** Itens por página no feed, favoritos e reviews ("ver mais" carrega outra página). */
export const PROFILE_PAGE_SIZE = 5
/** Itens por página nas listas abertas pelos números do topo (assistidos etc.). */
export const PROFILE_LIST_PAGE_SIZE = 10

const PROFILE_USER_FIELDS = 'id name username following_count followers_count followed_by_viewer'

export interface ProfileData {
  user: ProfileUser
  watched: number
  toWatch: number
  evaluated: number
}

interface ProfileResponse {
  user: ProfileUser | null
}

interface CountsResponse {
  watched: { total: number }
  toWatch: { total: number }
  evaluated: { total: number } | null
}

/**
 * Perfil público pelo username (SSR + idioma da requisição): dono e números do cabeçalho.
 * `null` quando o username não existe (a página responde 404).
 */
export function useProfile(username: Ref<string>) {
  const gql = useGraphql()

  return useAsyncData<ProfileData | null>(
    () => `profile:${username.value}`,
    async () => {
      const res = await gql<ProfileResponse>(
        `query ProfileUser($username: String!) { user: userByUsername(username: $username) { ${PROFILE_USER_FIELDS} } }`,
        { username: username.value },
      )
      const user = res.data?.user
      if (!user) return null
      const counts = await gql<CountsResponse>(
        `query ProfileCounts($id: ID!) {
          watched: watchedMoviesByUser(user_id: $id) { total }
          toWatch: getAllMoviesToBeWatched(user_id: $id) { total }
          evaluated: TotalEvaluatedMoviesByUser(user_id: $id) { total }
        }`,
        { id: user.id },
      )
      return {
        user,
        watched: counts.data?.watched.total ?? 0,
        toWatch: counts.data?.toWatch.total ?? 0,
        evaluated: counts.data?.evaluated?.total ?? 0,
      }
    },
  )
}

/** Consultas das visões do feed do perfil (todas respeitam a visibilidade de quem pergunta). */
export function useProfileQueries() {
  const gql = useGraphql()

  async function activity(userId: string, offset: number): Promise<PageResult<Activity> | null> {
    const res = await gql<{ page: { items: Activity[], has_more: boolean } }>(
      `query ProfileActivity($id: ID!, $offset: Int, $limit: Int) {
        page: userActivity(user_id: $id, offset: $offset, limit: $limit) {
          has_more
          items { id type created_at rating liked movie { ${MOVIE_FIELDS} } target_user { id name username } }
        }
      }`,
      { id: userId, offset, limit: PROFILE_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.items, hasMore: res.data.page.has_more } : null
  }

  async function favorites(userId: string, offset: number): Promise<PageResult<Movie> | null> {
    const res = await gql<{ page: { movies: Movie[], has_more: boolean } }>(
      `query ProfileFavorites($id: ID!, $offset: Int, $limit: Int) {
        page: favoriteMoviesByUser(user_id: $id, offset: $offset, limit: $limit) { has_more movies { ${MOVIE_FIELDS} } }
      }`,
      { id: userId, offset, limit: PROFILE_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.movies, hasMore: res.data.page.has_more } : null
  }

  async function reviews(userId: string, offset: number): Promise<PageResult<ProfileReview> | null> {
    const res = await gql<{ page: { items: ProfileReview[], has_more: boolean } }>(
      `query ProfileReviews($id: ID!, $offset: Int, $limit: Int) {
        page: reviewsByUser(user_id: $id, offset: $offset, limit: $limit) {
          has_more items { id rating review updated_at likes_count liked_by_viewer movie { ${MOVIE_FIELDS} } }
        }
      }`,
      { id: userId, offset, limit: PROFILE_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.items, hasMore: res.data.page.has_more } : null
  }

  async function movieList(userId: string, list: 'WATCHED' | 'TO_WATCH', offset: number): Promise<PageResult<Movie> | null> {
    // "Quero ver" mostra onde assistir no Brasil ao lado de cada filme.
    const extra = list === 'TO_WATCH' ? 'streaming_br { providers { id name logo_path } }' : ''
    const res = await gql<{ page: { movies: Movie[], has_more: boolean } }>(
      `query ProfileMovieList($id: ID!, $list: UserMovieList!, $offset: Int, $limit: Int) {
        page: userMovieList(user_id: $id, list: $list, offset: $offset, limit: $limit) { has_more movies { ${MOVIE_FIELDS} ${extra} } }
      }`,
      { id: userId, list, offset, limit: PROFILE_LIST_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.movies, hasMore: res.data.page.has_more } : null
  }

  async function rated(userId: string, offset: number): Promise<PageResult<RatedMovie> | null> {
    const res = await gql<{ page: { items: RatedMovie[], has_more: boolean } }>(
      `query ProfileRated($id: ID!, $offset: Int, $limit: Int) {
        page: ratedMoviesByUser(user_id: $id, offset: $offset, limit: $limit) {
          has_more items { id rating review updated_at likes_count liked_by_viewer movie { ${MOVIE_FIELDS} } }
        }
      }`,
      { id: userId, offset, limit: PROFILE_LIST_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.items, hasMore: res.data.page.has_more } : null
  }

  async function following(userId: string, offset: number): Promise<PageResult<ProfileFriend> | null> {
    const res = await gql<{ page: { items: ProfileFriend[], has_more: boolean } }>(
      `query ProfileFollowing($id: ID!, $offset: Int, $limit: Int) {
        page: followingByUser(user_id: $id, offset: $offset, limit: $limit) { has_more items { id name username followed_by_viewer } }
      }`,
      { id: userId, offset, limit: PROFILE_LIST_PAGE_SIZE },
    )
    return res.data ? { items: res.data.page.items, hasMore: res.data.page.has_more } : null
  }

  return { activity, favorites, reviews, movieList, rated, following }
}
