<script setup lang="ts">
import type { Movie } from '~/types/movie'

/** Visão "Favoritos": filmes marcados como favoritos, 5 por vez, mais recentes primeiro. */
const props = defineProps<{ userId: string, own: boolean }>()
const { t, locale } = useI18n()
const queries = useProfileQueries()

const list = usePagedList(
  () => `profile:favorites:${props.userId}:${locale.value}`,
  offset => queries.favorites(props.userId, offset),
)

const ranking = useRanking(toRef(props, 'userId'), { enabled: toRef(props, 'own') })
const togglingId = ref<string | null>(null)

function inRanking(movieId: string): boolean {
  return ranking.ids.value.has(movieId)
}

function toggleLabel(movie: Movie): string {
  return inRanking(movie.id)
    ? t('profile.ranking.remove', { title: movie.title })
    : t('profile.ranking.add', { title: movie.title })
}

function toggleTitle(movie: Movie): string {
  if (!inRanking(movie.id) && ranking.full.value) return t('profile.ranking.full')
  return toggleLabel(movie)
}

async function toggleRanking(movie: Movie): Promise<void> {
  if (togglingId.value !== null) return
  togglingId.value = movie.id
  try {
    if (inRanking(movie.id)) await ranking.remove(movie)
    else await ranking.add(movie)
  }
  finally {
    togglingId.value = null
  }
}
</script>

<template>
  <ProfilePagedList
    :count="list.items.value.length"
    :loading="list.loading.value"
    :failed="list.failed.value"
    :has-more="list.hasMore.value"
    :loading-more="list.loadingMore.value"
    :empty-text="own ? t('profile.empty.favoritesOwn') : t('profile.empty.favorites')"
    @more="list.loadMore"
  >
    <ProfileMovieCard
      v-for="movie in list.items.value"
      :key="movie.id"
      :movie="movie"
      :data-cy="`favorite-item-${movie.id}`"
    >
      <template v-if="own" #actions>
        <button
          type="button"
          class="profile-favorites__rank-toggle"
          :class="{ 'profile-favorites__rank-toggle--active': inRanking(movie.id) }"
          :aria-pressed="inRanking(movie.id)"
          :aria-label="toggleLabel(movie)"
          :title="toggleTitle(movie)"
          :disabled="ranking.loading.value || togglingId !== null || (!inRanking(movie.id) && ranking.full.value)"
          :data-cy="`favorite-ranking-toggle-${movie.id}`"
          @click="toggleRanking(movie)"
        >
          <BaseIcon name="trophy" :size="18" />
        </button>
      </template>
    </ProfileMovieCard>
  </ProfilePagedList>
</template>

<style lang="scss" scoped>
.profile-favorites {
  &__rank-toggle {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    align-self: center;
    width: 40px;
    height: 40px;
    border: 1px solid $border-subtle;
    border-radius: $radius-sm;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    cursor: pointer;
    transition:
      border-color $transition,
      background $transition,
      color $transition,
      box-shadow $transition;

    @include hover {
      border-color: $border-hover;
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }

    &--active {
      border-color: rgba(229, 25, 35, 0.55);
      background: rgba(229, 25, 35, 0.16);
      color: $red-bright;
      box-shadow: 0 0 14px rgba(229, 25, 35, 0.22);

      @include hover {
        border-color: rgba(229, 25, 35, 0.75);
        color: $red-bright;
      }
    }
  }
}
</style>
