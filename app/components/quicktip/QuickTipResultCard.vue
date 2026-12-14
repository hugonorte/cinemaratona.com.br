<script setup lang="ts">
import type { MovieSearchResult } from '~/composables/useMovieSearch'

/** Filme sugerido pela Dica rápida: pôster, título, ano e nota (cor pela faixa); leva à página do filme. */
const props = defineProps<{ movie: MovieSearchResult }>()
const { locale } = useI18n()
const moviePath = useMoviePath()

const score = computed(() => formatVote(props.movie.vote_average, locale.value))
const tier = computed(() => (props.movie.vote_average != null ? scoreTier(props.movie.vote_average) : null))
</script>

<template>
  <li class="quick-tip-card">
    <NuxtLink :to="moviePath(movie.id)" class="quick-tip-card__link" :data-cy="`quick-tip-result-${movie.id}`">
      <span class="quick-tip-card__poster">
        <MoviePoster :path="movie.poster_path" :title="movie.title" size="w342" />
        <span
          v-if="score && tier"
          class="quick-tip-card__score"
          :class="`quick-tip-card__score--${tier}`"
        >{{ score }}</span>
      </span>
      <span class="quick-tip-card__title">{{ movie.title }}</span>
      <span v-if="movie.release_date" class="quick-tip-card__year">{{ releaseYear(movie.release_date) }}</span>
    </NuxtLink>
  </li>
</template>

<style lang="scss" scoped>
.quick-tip-card {
  &__link {
    display: flex;
    flex-direction: column;
    gap: 4px;
    height: 100%;

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 4px;
      border-radius: $radius-md;
    }
  }

  &__poster {
    position: relative;
    display: block;
    aspect-ratio: 2 / 3;
    margin-bottom: 6px;
    overflow: hidden;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    transition:
      transform $transition,
      border-color $transition,
      box-shadow $transition;

    @include reduced-motion {
      transition: none;
    }
  }

  &__link:hover &__poster {
    border-color: $border-hover;
    box-shadow: $shadow-card-hover;
    transform: translateY(-3px);

    @include reduced-motion {
      transform: none;
    }
  }

  // Nota no canto do pôster, com a cor da faixa (≥ 9 verde, ≥ 7 azul...).
  &__score {
    position: absolute;
    top: 8px;
    right: 8px;
    padding: 3px 8px;
    border: 1px solid;
    border-radius: $radius-sm;
    background: rgba(7, 6, 8, 0.85);
    font-family: $font-heading;
    font-size: 0.85rem;
    font-weight: 800;

    @each $tier, $color in $score-colors {
      &--#{$tier} {
        border-color: rgba($color, 0.6);
        color: $color;
      }
    }
  }

  &__title {
    color: $white;
    font-family: $font-heading;
    font-size: 0.9rem;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  &__year {
    color: $text-muted;
    font-size: 0.78rem;
  }
}
</style>
