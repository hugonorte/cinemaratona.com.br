<script setup lang="ts">
import type { MovieDetails } from '~/types/movie'

/** Ficha do filme: país, título original, direção, gênero, descrição e data de lançamento. */
const props = defineProps<{ movie: MovieDetails }>()
const { t, locale } = useI18n()

const countries = computed(() => {
  if (props.movie.origin_country.length === 0) return null
  let names: Intl.DisplayNames | null = null
  try {
    names = new Intl.DisplayNames([locale.value], { type: 'region' })
  }
  catch {
    names = null
  }
  return props.movie.origin_country.map(code => names?.of(code) ?? code).join(', ')
})

const directors = computed(() => props.movie.credits?.directors.map(d => d.name).join(', ') || null)
const genres = computed(() => genreNames(props.movie.genres, 10) || null)
const release = computed(() => formatIsoDate(props.movie.release_date, locale.value))

const rows = computed(() => [
  { key: 'country', value: countries.value },
  { key: 'originalTitle', value: props.movie.original_title },
  { key: 'director', value: directors.value },
  { key: 'genres', value: genres.value },
  { key: 'overview', value: props.movie.overview || t('moviePage.noOverview') },
  { key: 'releaseDate', value: release.value },
])
</script>

<template>
  <dl class="movie-info-list">
    <div v-for="row in rows" :key="row.key" class="movie-info-list__row" :class="`movie-info-list__row--${row.key}`">
      <dt class="movie-info-list__term">
        {{ t(`moviePage.info.${row.key}`) }}
      </dt>
      <dd class="movie-info-list__value" :data-cy="`movie-${row.key}`">
        {{ row.value || t('moviePage.notInformed') }}
      </dd>
    </div>
  </dl>
</template>

<style lang="scss" scoped>
.movie-info-list {
  display: grid;
  gap: 16px;

  @include mq(sm) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 24px;
  }

  &__row {
    min-width: 0;

    &--overview {
      @include mq(sm) {
        grid-column: 1 / -1;
      }
    }
  }

  &__term {
    margin-bottom: 4px;
    color: $red-bright;
    font-family: $font-heading;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &__value {
    color: $text-primary;
    font-size: 0.95rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  &__row--overview &__value {
    color: $text-secondary;
  }
}
</style>
