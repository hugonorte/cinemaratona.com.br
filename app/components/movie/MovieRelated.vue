<script setup lang="ts">
/**
 * Filmes relacionados (até 4 miniaturas), abaixo da ficha do filme. A regra de escolha fica na
 * API (relatedMovies): ator principal → diretor → segundo ator → mesmo gênero.
 * Carrega no navegador, sem atrasar a página; some se não houver nenhum.
 */
interface RelatedMovie {
  id: string
  title: string
  release_date: string | null
  poster_path: string | null
}

const props = defineProps<{ movieId: string }>()
const { t, locale } = useI18n()
const gql = useGraphql()
const moviePath = useMoviePath()

const { data: movies, status } = useAsyncData(
  () => `movie-related:${props.movieId}:${locale.value}`,
  async () => {
    const res = await gql<{ relatedMovies: RelatedMovie[] }>(
      `query RelatedMovies($id: ID!) { relatedMovies(movie_id: $id) { id title release_date poster_path } }`,
      { id: props.movieId },
    )
    return res.data?.relatedMovies ?? []
  },
  { server: false, lazy: true, default: () => [] as RelatedMovie[] },
)

const loading = computed(() => status.value === 'idle' || status.value === 'pending')
</script>

<template>
  <section v-if="loading || movies.length" class="movie-related" aria-labelledby="movie-related-title">
    <h2 id="movie-related-title" class="movie-related__title">
      {{ t('moviePage.related') }}
    </h2>

    <ul v-if="loading" class="movie-related__items" aria-hidden="true">
      <li v-for="n in 4" :key="n" class="movie-related__item movie-related__item--placeholder">
        <div class="movie-related__poster" />
      </li>
    </ul>
    <ul v-else class="movie-related__items" data-cy="movie-related">
      <li v-for="movie in movies" :key="movie.id" class="movie-related__item">
        <NuxtLink :to="moviePath(movie.id)" class="movie-related__link" data-cy="movie-related-link">
          <div class="movie-related__poster">
            <MoviePoster :path="movie.poster_path" :title="movie.title" size="w185" />
          </div>
          <span class="movie-related__name">{{ movie.title }}</span>
          <span v-if="releaseYear(movie.release_date)" class="movie-related__year">{{ releaseYear(movie.release_date) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<style lang="scss" scoped>
.movie-related {
  margin-top: 28px;

  &__title {
    margin-bottom: 12px;
    color: $red-bright;
    font-family: $font-heading;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  // Mobile first: 2 por linha; a partir de sm, os 4 lado a lado.
  &__items {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;

    @include mq(sm) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  &__item {
    min-width: 0;
  }

  &__link {
    display: block;
    border-radius: $radius-sm;

    @include hover {
      .movie-related__poster {
        border-color: rgba(229, 25, 35, 0.55);
        transform: translateY(-2px);
      }

      .movie-related__name {
        color: $white;
      }
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 3px;
    }
  }

  &__poster {
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: $bg-poster;
    transition:
      border-color $transition,
      transform $transition;

    @include reduced-motion {
      transition: none;
    }

    :deep(.movie-poster) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__item--placeholder &__poster {
    border-color: $border-subtle;
    opacity: 0.6;
  }

  &__name {
    @include line-clamp(2);

    margin-top: 8px;
    color: $text-primary;
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1.3;
    transition: color $transition;
  }

  &__year {
    display: block;
    margin-top: 2px;
    color: $text-muted;
    font-size: 0.78rem;
  }
}
</style>
