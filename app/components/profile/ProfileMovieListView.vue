<script setup lang="ts">
/**
 * Visões "Assistidos" e "Quero ver" (abertas pelos números do topo): filmes do mais recente
 * para o mais antigo, 10 por vez. Em "Quero ver", ao lado de cada filme, onde assistir no Brasil.
 */
const props = defineProps<{ userId: string, own: boolean, list: 'WATCHED' | 'TO_WATCH' }>()
const { t, locale } = useI18n()
const queries = useProfileQueries()

const items = usePagedList(
  () => `profile:list:${props.list}:${props.userId}:${locale.value}`,
  offset => queries.movieList(props.userId, props.list, offset),
)
const key = computed(() => (props.list === 'WATCHED' ? 'watched' : 'toWatch'))
</script>

<template>
  <ProfilePagedList
    :count="items.items.value.length"
    :loading="items.loading.value"
    :failed="items.failed.value"
    :has-more="items.hasMore.value"
    :loading-more="items.loadingMore.value"
    :empty-text="own ? t(`profile.empty.${key}Own`) : t(`profile.empty.${key}`)"
    @more="items.loadMore"
  >
    <ProfileMovieCard v-for="movie in items.items.value" :key="movie.id" :movie="movie" :data-cy="`list-item-${movie.id}`">
      <template v-if="list === 'TO_WATCH'" #actions>
        <div class="profile-movie-list__streaming" data-cy="list-streaming">
          <span class="profile-movie-list__streaming-label">{{ t('moviePage.streaming.title') }}</span>
          <StreamingLogos v-if="movie.streaming_br?.providers.length" :providers="movie.streaming_br.providers" size="sm" />
          <span v-else class="profile-movie-list__streaming-none">
            {{ movie.streaming_br ? t('profile.lists.noStreaming') : t('moviePage.streaming.unavailable') }}
          </span>
        </div>
      </template>
    </ProfileMovieCard>
  </ProfilePagedList>
</template>

<style lang="scss" scoped>
.profile-movie-list {
  // Celular: linha própria embaixo do filme; sm: coluna ao lado do card.
  &__streaming {
    display: flex;
    flex: 1 0 100%;
    flex-direction: column;
    gap: 6px;
    padding-top: 10px;
    border-top: 1px solid $border-subtle;

    @include mq(sm) {
      flex: 0 1 220px;
      align-self: center;
      padding: 0 0 0 16px;
      border-top: none;
      border-left: 1px solid $border-subtle;
    }
  }

  &__streaming-label {
    color: $red-bright;
    font-family: $font-heading;
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &__streaming-none {
    color: $text-muted;
    font-size: 0.8rem;
    line-height: 1.4;
  }
}
</style>
