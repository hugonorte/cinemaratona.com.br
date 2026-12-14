<script setup lang="ts">
import type { Movie } from '~/types/movie'

/** Grade responsiva de cards: 2 colunas no celular, 3 no tablet, 5 no desktop. */
withDefaults(defineProps<{
  movies: Movie[]
  badge?: 'rating' | 'release' | 'none'
  loading?: boolean
  skeletons?: number
  /** Só uma fileira (prévia de lista): 4 cards (2×2) no celular, 3 no tablet, 5 no desktop. */
  singleRow?: boolean
}>(), { badge: 'rating', loading: false, skeletons: 5, singleRow: false })
</script>

<template>
  <ul class="movie-grid" :class="{ 'movie-grid--single-row': singleRow }" :aria-busy="loading || undefined">
    <template v-if="loading">
      <li v-for="i in skeletons" :key="`s${i}`" class="movie-grid__skeleton" aria-hidden="true" />
    </template>
    <li v-for="movie in movies" v-else :key="movie.id">
      <MovieCard :movie="movie" :badge="badge" />
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.movie-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  @include mq(sm) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
  }

  @include mq(lg) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  > li {
    display: flex;

    > * {
      flex: 1;
    }
  }

  &--single-row > li:nth-child(n + 5) {
    display: none;
  }

  &--single-row > li:nth-child(4) {
    @include mq(sm) {
      display: none;
    }

    @include mq(lg) {
      display: flex;
    }
  }

  &--single-row > li:nth-child(5) {
    @include mq(lg) {
      display: flex;
    }
  }

  &__skeleton {
    aspect-ratio: 2 / 3.6;
    border-radius: $radius-md;
    background: linear-gradient(100deg, $bg-card 30%, $bg-card-hover 50%, $bg-card 70%);
    background-size: 300% 100%;
    animation: movie-grid-shimmer 1.4s ease-in-out infinite;

    @include reduced-motion {
      animation: none;
    }
  }
}

@keyframes movie-grid-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: 0 0;
  }
}
</style>
