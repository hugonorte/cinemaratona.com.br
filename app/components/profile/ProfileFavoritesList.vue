<script setup lang="ts">
/** Visão "Favoritos": filmes marcados como favoritos, 5 por vez, mais recentes primeiro. */
const props = defineProps<{ userId: string, own: boolean }>()
const { t, locale } = useI18n()
const queries = useProfileQueries()

const list = usePagedList(
  () => `profile:favorites:${props.userId}:${locale.value}`,
  offset => queries.favorites(props.userId, offset),
)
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
    <ProfileMovieCard v-for="movie in list.items.value" :key="movie.id" :movie="movie" />
  </ProfilePagedList>
</template>
