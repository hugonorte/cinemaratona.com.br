<script setup lang="ts">
/**
 * Listagem genérica de filmes (/filmes): o critério vem na URL e pode ser combinado (ver
 * useMovieListPath). Chega-se aqui pelos links do elenco, da direção e dos gêneros na página do
 * filme e pelo "Ver todos" das listas da home. A 1ª página vem do servidor; "Ver mais" busca as
 * seguintes.
 */
const route = useRoute()
const { t } = useI18n()

const filter = computed(() => movieListFilterFromQuery(route.query))
const list = await useMovieList(filter)
const { title, seoTitle, seoDescription, chips } = useMovieListTitle(list.criteria)

useSeoMeta({
  title: () => seoTitle.value,
  ogTitle: () => `${seoTitle.value} — Cinemaratona`,
  description: () => seoDescription.value,
  ogDescription: () => seoDescription.value,
  ogImageAlt: () => seoTitle.value,
})
</script>

<template>
  <section class="movie-list-page" aria-labelledby="movie-list-title">
    <div class="container">
      <MovieListHeading id="movie-list-title" :title="title" :chips="chips" />

      <p v-if="list.failed.value" class="movie-list-page__message" role="alert" data-cy="movie-list-failed">
        {{ t('movieList.unavailable') }}
      </p>
      <p v-else-if="!list.loading.value && list.movies.value.length === 0" class="movie-list-page__message" data-cy="movie-list-empty">
        {{ t('movieList.empty') }}
      </p>
      <template v-else>
        <MovieGrid :movies="list.movies.value" :loading="list.loading.value" :skeletons="10" data-cy="movie-list" />
        <div v-if="list.hasMore.value" class="movie-list-page__more">
          <BaseButton variant="outline" :loading="list.loadingMore.value" data-cy="load-more" @click="list.loadMore">
            {{ t('profile.loadMore') }}
          </BaseButton>
        </div>
      </template>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.movie-list-page {
  padding: 28px 0 48px;

  @include mq(md) {
    padding: 40px 0 64px;
  }

  &__message {
    color: $text-secondary;
    font-size: 0.95rem;
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: 28px;
  }
}
</style>
