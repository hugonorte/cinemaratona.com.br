<script setup lang="ts">
import type { Movie } from '~/types/movie'

/**
 * Card de filme. O card inteiro leva à página do filme (link "esticado" sobre o card) e o
 * marcador salva na lista; link e botão são elementos separados, sem um dentro do outro.
 */
const props = withDefaults(defineProps<{
  movie: Movie
  /** rating: nota do TMDB; release: data de estreia. */
  badge?: 'rating' | 'release' | 'none'
}>(), { badge: 'rating' })

const { t, locale } = useI18n()
const moviePath = useMoviePath()
const watchlist = useWatchlist()

const saved = computed(() => watchlist.isSaved(props.movie.id))
const vote = computed(() => formatVote(props.movie.vote_average, locale.value))
const release = computed(() => releaseDayMonth(props.movie.release_date, locale.value))
const genres = computed(() => genreNames(props.movie.genres, 2))
</script>

<template>
  <article class="movie-card" :class="{ 'movie-card--saved': saved }">
    <div class="movie-card__poster">
      <MoviePoster :path="movie.poster_path" :title="movie.title" class="movie-card__image" />
      <div class="movie-card__gradient" aria-hidden="true" />

      <ReleaseBadge
        v-if="badge === 'release' && release"
        class="movie-card__release"
        :day="release.day"
        :month="release.month"
        :label="t('movie.releaseOn', { date: `${release.day} ${release.month}` })"
      />
      <RatingBadge v-if="badge === 'rating' && vote" class="movie-card__rating" :value="vote" />
    </div>

    <div class="movie-card__info">
      <h3 class="movie-card__title">
        <NuxtLink :to="moviePath(movie.id)" class="movie-card__open" data-cy="movie-card-link">
          {{ movie.title }}
        </NuxtLink>
      </h3>
      <p v-if="genres" class="movie-card__genres">
        {{ genres }}
      </p>
    </div>

    <button
      type="button"
      class="movie-card__save"
      :aria-label="saved ? t('movie.savedA11y', { title: movie.title }) : t('movie.saveA11y', { title: movie.title })"
      :aria-pressed="saved"
      @click="watchlist.save(movie)"
    >
      <BaseIcon name="bookmark" :filled="saved" :size="15" />
    </button>
  </article>
</template>

<style lang="scss" scoped>
.movie-card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: $bg-card;
  border: 1px solid $border-subtle;
  border-radius: $radius-md;
  transition:
    transform $transition,
    border-color $transition,
    box-shadow $transition;

  &:focus-within,
  &:hover {
    border-color: $border-hover;
  }

  @include hover {
    transform: translateY(-6px);
    box-shadow: $shadow-card-hover;

    .movie-card__image {
      transform: scale(1.06);
    }

    .movie-card__save {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &__poster {
    position: relative;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    background: $bg-poster;
  }

  &__image {
    transition: transform 0.55s $ease-out;
  }

  &__gradient {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(180deg, rgba(7, 6, 8, 0.08) 0%, transparent 45%, rgba(12, 10, 15, 0.88) 88%, $bg-card 100%);
  }

  &__release {
    position: absolute;
    top: 0;
    left: 10px;
    z-index: 3;
  }

  &__rating {
    position: absolute;
    right: 10px;
    bottom: 10px;
    z-index: 2;
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px 14px;

    @include mq(sm) {
      padding: 12px 14px 16px;
    }
  }

  &__title {
    @include line-clamp(2);

    color: $white;
    font-size: 0.88rem;
    font-weight: 700;
    line-height: 1.3;

    @include mq(sm) {
      font-size: 0.93rem;
    }
  }

  // Botão "esticado": o ::after cobre o card inteiro e o torna clicável
  &__open {
    color: inherit;
    text-align: left;
    font-weight: inherit;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
    }

    &:focus-visible {
      outline: none;

      &::after {
        outline: 2px solid $gold;
        outline-offset: -2px;
        border-radius: $radius-md;
      }
    }
  }

  &__genres {
    color: $text-muted;
    font-size: 0.76rem;
    line-height: 1.4;
  }

  // Marcador: sempre visível no toque; no desktop aparece no hover (ou se já salvo)
  &__save {
    @include glass;

    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 50%;
    color: $white;
    transition: all 0.22s ease;

    @media (hover: hover) and (pointer: fine) {
      width: 34px;
      height: 34px;
      opacity: 0;
      transform: translateY(-4px);

      &:focus-visible {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @include hover {
      background: $red-primary;
      border-color: $red-primary;
    }
  }

  &--saved &__save {
    opacity: 1;
    transform: translateY(0);
    background: $gold;
    border-color: $gold;
    color: $ink;
  }
}
</style>
