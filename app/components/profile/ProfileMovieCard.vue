<script setup lang="ts">
import type { Movie } from '~/types/movie'

/**
 * Card horizontal de filme (favoritos, reviews, ranking): pôster, título, ano e gêneros, e
 * opcionalmente posição no ranking, nota do usuário (1–10), data e texto (slot padrão).
 */
const props = withDefaults(defineProps<{
  movie: Movie
  position?: number | null
  rating?: number | null
  date?: string | null
}>(), { position: null, rating: null, date: null })

const { t } = useI18n()
const shortDate = useShortDate()
const moviePath = useMoviePath()

const meta = computed(() => [releaseYear(props.movie.release_date), genreNames(props.movie.genres, 2)].filter(Boolean).join(' • '))
</script>

<template>
  <li class="profile-movie-card" :class="{ 'profile-movie-card--ranked': position != null }">
    <!-- Antes da posição (ex.: alça de arrastar do ranking). -->
    <slot name="handle" />
    <span v-if="position != null" class="profile-movie-card__position" :aria-label="t('profile.position', { n: position })">
      {{ position }}
    </span>

    <div class="profile-movie-card__poster">
      <NuxtLink
        :to="moviePath(movie.id)"
        class="profile-movie-card__poster-link"
        :aria-label="t('profile.openMovie', { title: movie.title })"
      >
        <MoviePoster :path="movie.poster_path" :title="movie.title" size="w185" />
      </NuxtLink>
      <span v-if="rating != null" class="profile-movie-card__rating" :aria-label="t('profile.ratingLabel', { n: rating })">
        <BaseIcon name="star" filled :size="11" />
        {{ rating }}<small>/10</small>
      </span>
    </div>

    <div class="profile-movie-card__body">
      <h3 class="profile-movie-card__title">
        <NuxtLink :to="moviePath(movie.id)" class="profile-movie-card__title-button">
          {{ movie.title }}
        </NuxtLink>
      </h3>
      <p v-if="meta" class="profile-movie-card__meta">
        {{ meta }}
        <template v-if="date">
          • <time :datetime="date">{{ shortDate(date) }}</time>
        </template>
      </p>
      <slot />
    </div>
    <!-- Depois do conteúdo (ex.: subir, descer, remover no ranking). -->
    <slot name="actions" />
  </li>
</template>

<style lang="scss" scoped>
.profile-movie-card {
  display: flex;
  // O slot `actions` pode ocupar uma linha própria no celular (ex.: streamings).
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 14px;
  padding: 12px;
  border: 1px solid $border-subtle;
  border-radius: $radius-md;
  background: $bg-card;
  transition:
    border-color $transition,
    background $transition;

  @include mq(sm) {
    gap: 18px;
    padding: 14px 18px;
  }

  @include hover {
    border-color: $border-hover;
    background: $bg-card-hover;
  }

  &--ranked {
    align-items: center;
  }

  &__position {
    flex-shrink: 0;
    min-width: 2ch;
    color: $red-bright;
    font-family: $font-display;
    font-size: 1.9rem;
    line-height: 1;
    text-align: center;
    text-shadow: 0 0 14px rgba(229, 25, 35, 0.45);

    @include mq(sm) {
      min-width: 2.4ch;
      font-size: 2.3rem;
    }
  }

  &__poster {
    position: relative;
    flex-shrink: 0;
    width: 64px;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;

    @include mq(sm) {
      width: 76px;
    }
  }

  &__poster-link {
    display: block;
    width: 100%;
    height: 100%;
  }

  &__body {
    flex: 1 1 0;
    min-width: 0;
  }

  &__title {
    font-family: $font-heading;
    font-size: 0.98rem;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  &__title-button {
    color: $white;
    text-align: left;
    transition: color $transition;

    @include hover {
      color: $red-bright;
    }
  }

  &__rating {
    @include glass;

    position: absolute;
    right: 4px;
    bottom: 4px;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px 5px;
    border: 1px solid rgba(255, 204, 0, 0.35);
    border-radius: $radius-sm;
    color: $gold;
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    pointer-events: none;

    @include mq(sm) {
      right: 5px;
      bottom: 5px;
      padding: 2px 6px;
      font-size: 0.75rem;
    }

    small {
      color: $text-secondary;
      font-size: 0.62rem;
      font-weight: 500;
    }
  }

  &__meta {
    margin-top: 4px;
    color: $text-muted;
    font-size: 0.8rem;
  }
}
</style>
