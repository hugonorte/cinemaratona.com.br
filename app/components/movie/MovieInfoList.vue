<script setup lang="ts">
import type { MovieDetails } from '~/types/movie'

/**
 * Ficha do filme: país, título original, direção, gênero, descrição e data de lançamento.
 * Cada diretor e cada gênero leva à listagem de filmes (/filmes?diretor= / ?genero=).
 */
const props = defineProps<{ movie: MovieDetails }>()
const { t, locale } = useI18n()
const movieListPath = useMovieListPath()

interface InfoLink { id: string, label: string, to: ReturnType<typeof movieListPath> }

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

const directors = computed<InfoLink[]>(() =>
  (props.movie.credits?.directors ?? []).map(d => ({ id: d.id, label: d.name, to: movieListPath({ diretor: d.id }) })),
)
const genres = computed<InfoLink[]>(() =>
  props.movie.genres.slice(0, 10).map(g => ({ id: g.id, label: g.name, to: movieListPath({ genero: g.id }) })),
)
const release = computed(() => formatIsoDate(props.movie.release_date, locale.value))

const rows = computed<Array<{ key: string, value: string | null, links?: InfoLink[] }>>(() => [
  { key: 'country', value: countries.value },
  { key: 'originalTitle', value: props.movie.original_title },
  { key: 'director', value: null, links: directors.value },
  { key: 'genres', value: null, links: genres.value },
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
        <template v-if="row.links?.length">
          <template v-for="(link, i) in row.links" :key="link.id">
            <NuxtLink :to="link.to" class="movie-info-list__link" :data-cy="`movie-${row.key}-link`">{{ link.label }}</NuxtLink><template v-if="i < row.links.length - 1">, </template>
          </template>
        </template>
        <template v-else>
          {{ row.value || t('moviePage.notInformed') }}
        </template>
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

  &__link {
    color: $text-primary;
    text-decoration: underline;
    text-decoration-color: rgba(229, 25, 35, 0.55);
    text-underline-offset: 3px;
    transition:
      color $transition,
      text-decoration-color $transition;

    @include hover {
      color: $red-bright;
      text-decoration-color: currentColor;
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 2px;
      border-radius: 2px;
    }
  }

  &__row--overview &__value {
    color: $text-secondary;
  }
}
</style>
