import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('Quero reassistir e recomendação de filme a um amigo', () => {
  it('MovieActions alterna Quero assistir ↔ Quero reassistir e exibe Recomendar esse filme quando assistido', () => {
    const actions = read('app/components/movie/MovieActions.vue')

    expect(actions).toContain('moviePage.actions.rewatch')
    expect(actions).toContain('moviePage.actions.addToList')
    expect(actions).toContain('v-if="watched"')
    expect(actions).toContain('data-cy="movie-recommend"')
    expect(actions).toContain('moviePage.actions.recommend')
    expect(actions).toContain('$emit(\'recommend\')')
  })

  it('MovieRecommendModal exibe mensagem, busca de amigos, seleção única e submissão', () => {
    const modal = read('app/components/movie/MovieRecommendModal.vue')

    expect(modal).toContain('moviePage.recommend.title')
    expect(modal).toContain('moviePage.recommend.searchLabel')
    expect(modal).toContain('moviePage.recommend.searchPlaceholder')
    expect(modal).toContain('searchMyFriends')
    expect(modal).toContain('recommendMovieToFriend')
    expect(modal).toContain('data-cy="recommend-modal"')
    expect(modal).toContain('data-cy="recommend-search-input"')
    expect(modal).toContain('data-cy="recommend-submit"')
  })

  it('ActivityCard e types/profile suportam atividade RECOMMENDATION com nome do amigo', () => {
    const card = read('app/components/profile/ActivityCard.vue')
    const types = read('app/types/profile.ts')

    expect(types).toContain('\'RECOMMENDATION\'')
    expect(card).toContain('RECOMMENDATION: \'recommendation\'')
    expect(card).toContain('activity.type === \'RECOMMENDATION\'')
    expect(card).toContain('activity.target_user.name')
  })

  it('backend restringe busca aos amigos seguidos e valida amizade no envio da recomendação', () => {
    const schema = read('layers/api/server/graphql/schema.graphql')
    const dbSchema = read('layers/api/server/db/schema.ts')
    const friendshipService = read('layers/api/server/services/friendship.service.ts')
    const movieResolvers = read('layers/api/server/graphql/resolvers/movie.resolvers.ts')

    expect(schema).toContain('RECOMMENDATION')
    expect(schema).toContain('searchMyFriends(')
    expect(schema).toContain('recommendMovieToFriend(')
    expect(dbSchema).toContain('\'recommendation\'')
    expect(friendshipService).toContain('export async function searchFollowing(')
    expect(movieResolvers).toContain('async recommendMovieToFriend(')
    expect(movieResolvers).toContain('followedAmong(')
    expect(movieResolvers).toContain('type: \'recommendation\'')
  })

  it.each(['pt-BR', 'en-US', 'es-ES'])('locale %s contém todas as chaves de reassistir e recomendação', (locale) => {
    const json = JSON.parse(read(`i18n/locales/${locale}.json`)) as {
      profile?: { activity?: Record<string, string> }
      moviePage?: {
        actions?: Record<string, string>
        recommend?: Record<string, string>
      }
      toast?: Record<string, string>
    }

    expect(json.moviePage?.actions?.rewatch).toBeTruthy()
    expect(json.moviePage?.actions?.recommend).toBeTruthy()
    expect(json.moviePage?.recommend?.title).toBeTruthy()
    expect(json.moviePage?.recommend?.searchLabel).toBeTruthy()
    expect(json.moviePage?.recommend?.searchPlaceholder).toBeTruthy()
    expect(json.moviePage?.recommend?.submit).toBeTruthy()
    expect(json.profile?.activity?.recommendation).toBeTruthy()
    expect(json.toast?.recommended).toBeTruthy()
  })

  it('pt-BR usa os textos exatos solicitados para reassistir, modal de recomendação e feed', () => {
    const json = JSON.parse(read('i18n/locales/pt-BR.json')) as {
      profile?: { activity?: Record<string, string> }
      moviePage?: {
        actions?: Record<string, string>
        recommend?: Record<string, string>
      }
    }

    expect(json.moviePage?.actions?.rewatch).toBe('Quero reassistir')
    expect(json.moviePage?.actions?.recommend).toBe('Recomendar esse filme')
    expect(json.moviePage?.recommend?.title).toBe('Recomende o filme {title} a um amigo.')
    expect(json.moviePage?.recommend?.searchLabel).toBe('Digite o nome de um amigo para compartilhar esse filme')
    expect(json.moviePage?.recommend?.searchPlaceholder).toBe('Nome de um amigo')
    expect(json.profile?.activity?.recommendation).toBe('O usuário {user} indicou o filme {movie} para você.')
    expect(json.profile?.activity?.recLiked).toBe('O usuário {user} curtiu a sua recomendação')
  })

  it('recomendação é privada para o destinatário e suporta toggle curtir com notificação no feed do remetente', () => {
    const schema = read('layers/api/server/graphql/schema.graphql')
    const dbSchema = read('layers/api/server/db/schema.ts')
    const activityService = read('layers/api/server/services/activity.service.ts')
    const movieResolvers = read('layers/api/server/graphql/resolvers/movie.resolvers.ts')
    const activityCard = read('app/components/profile/ActivityCard.vue')
    const activityList = read('app/components/profile/ProfileActivityList.vue')

    expect(dbSchema).toContain('\'rec_liked\'')
    expect(dbSchema).toContain('liked: boolean(\'liked\')')
    expect(schema).toContain('REC_LIKED')
    expect(schema).toContain('likeRecommendation(')
    expect(schema).toContain('unlikeRecommendation(')
    expect(movieResolvers).toContain('visibility: \'private\'')
    expect(activityService).toContain('export async function likeRecommendation(')
    expect(activityService).toContain('export async function unlikeRecommendation(')
    expect(activityService).toContain('type: \'rec_liked\'')
    expect(activityList).toContain(':own="own"')
    expect(activityCard).toContain('REC_LIKED: \'recLiked\'')
    expect(activityCard).toContain('data-cy="recommendation-like"')
    expect(activityCard).toContain('likeRecommendation')
    expect(activityCard).toContain('unlikeRecommendation')
  })
})
