<script setup lang="ts">
import { TAB_VIEWS } from '~/types/profile'
import type { ProfileView } from '~/types/profile'

/**
 * Visão principal do perfil: título da visão atual e, ao lado, os ícones que trocam entre
 * Feed (histórico), Favoritos, Reviews e Ranking. Os números do topo abrem aqui as listas
 * de assistidos, quero ver, avaliados e amigos.
 */
defineProps<{ userId: string, own: boolean }>()
const view = defineModel<ProfileView>({ required: true })
const { t } = useI18n()

const VIEWS: Record<ProfileView, { component: ReturnType<typeof resolveComponent>, props?: Record<string, unknown> }> = {
  'feed': { component: resolveComponent('ProfileActivityList') },
  'favoritos': { component: resolveComponent('ProfileFavoritesList') },
  'reviews': { component: resolveComponent('ProfileReviewsList') },
  'ranking': { component: resolveComponent('ProfileRankingList') },
  'assistidos': { component: resolveComponent('ProfileMovieListView'), props: { list: 'WATCHED' } },
  'quero-ver': { component: resolveComponent('ProfileMovieListView'), props: { list: 'TO_WATCH' } },
  'avaliados': { component: resolveComponent('ProfileRatedList') },
  'amigos': { component: resolveComponent('ProfileFollowingList') },
}
</script>

<template>
  <section id="profile-feed" class="profile-feed" aria-labelledby="profile-feed-title">
    <div class="container profile-feed__inner">
      <header class="profile-feed__header">
        <SectionHeading id="profile-feed-title" align="left">
          {{ t(`profile.views.${view}`) }}
        </SectionHeading>
        <ProfileViewTabs v-model="view" controls="profile-feed-panel" />
      </header>

      <div
        id="profile-feed-panel"
        class="profile-feed__panel"
        role="tabpanel"
        :aria-labelledby="(TAB_VIEWS as readonly string[]).includes(view) ? `profile-tab-${view}` : 'profile-feed-title'"
        data-cy="profile-feed"
      >
        <component
          :is="VIEWS[view].component"
          :key="`${view}:${userId}`"
          :user-id="userId"
          :own="own"
          v-bind="VIEWS[view].props"
        />
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.profile-feed {
  padding: 28px 0 40px;
  // Link com #profile-feed (números do topo): o título não fica atrás do cabeçalho fixo.
  scroll-margin-top: $header-height;

  @include mq(md) {
    scroll-margin-top: $header-height-md;
  }

  @include mq(md) {
    padding: 36px 0 56px;
  }

  // Cards em coluna única e confortável de ler, mesmo em telas largas.
  &__inner {
    max-width: 820px;
  }

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px 20px;
    margin-bottom: 20px;

    @include mq(md) {
      margin-bottom: 24px;
    }
  }
}
</style>
