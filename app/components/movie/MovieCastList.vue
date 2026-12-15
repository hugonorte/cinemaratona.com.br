<script setup lang="ts">
import type { CastMember } from '~/types/movie'

/**
 * Elenco: foto (ou iniciais), nome e personagem; cada pessoa leva aos filmes dela (/filmes?ator=).
 * Celular: rolagem lateral; lg: coluna.
 */
defineProps<{ cast: CastMember[] }>()
const { t } = useI18n()
const movieListPath = useMovieListPath()
const tmdbImage = useTmdbImage()
// Fotos que falharam ao carregar viram iniciais.
const failed = ref(new Set<string>())
const markFailed = (id: string) => (failed.value = new Set(failed.value).add(id))
</script>

<template>
  <section class="movie-cast-list" aria-labelledby="movie-cast-title">
    <h2 id="movie-cast-title" class="movie-cast-list__title">
      {{ t('moviePage.cast') }}
    </h2>
    <p v-if="cast.length === 0" class="movie-cast-list__empty">
      {{ t('moviePage.castEmpty') }}
    </p>
    <ul v-else class="movie-cast-list__items" data-cy="movie-cast">
      <li v-for="person in cast" :key="person.id">
        <NuxtLink
          :to="movieListPath({ ator: person.id })"
          class="movie-cast-list__person"
          :title="t('movieList.title.cast', { name: person.name })"
          data-cy="movie-cast-link"
        >
          <img
            v-if="person.profile_path && !failed.has(person.id)"
            class="movie-cast-list__photo"
            :src="tmdbImage(person.profile_path, 'w185')!"
            :alt="person.name"
            loading="lazy"
            decoding="async"
            width="56"
            height="84"
            @error="markFailed(person.id)"
          >
          <UserAvatar v-else class="movie-cast-list__photo movie-cast-list__photo--fallback" :name="person.name" :size="56" />
          <div class="movie-cast-list__info">
            <strong class="movie-cast-list__name">{{ person.name }}</strong>
            <span v-if="person.character" class="movie-cast-list__character">{{ person.character }}</span>
          </div>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<style lang="scss" scoped>
.movie-cast-list {
  min-width: 0;

  &__title {
    @include heading-caps(1rem, 1.1rem);

    margin-bottom: 14px;
  }

  &__empty {
    color: $text-muted;
    font-size: 0.9rem;
  }

  // Mobile first: faixa com rolagem horizontal; a partir de lg, lista vertical na coluna lateral.
  &__items {
    display: grid;
    grid-auto-columns: minmax(220px, 70%);
    grid-auto-flow: column;
    gap: 12px;
    overflow-x: auto;
    padding-bottom: 8px;
    scroll-snap-type: x mandatory;
    scrollbar-color: rgba(229, 25, 35, 0.5) transparent;
    scrollbar-width: thin;

    @include mq(sm) {
      grid-auto-columns: 240px;
    }

    @include mq(lg) {
      grid-auto-columns: auto;
      grid-auto-flow: row;
      overflow: visible;
      padding-bottom: 0;
    }
  }

  &__person {
    display: flex;
    height: 100%;
    color: inherit;
    transition: border-color $transition;

    @include hover {
      border-color: rgba(229, 25, 35, 0.55);

      .movie-cast-list__name {
        color: $red-bright;
      }
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 2px;
    }

    align-items: center;
    gap: 12px;
    padding: 8px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: $bg-card;
    scroll-snap-align: start;
  }

  &__photo {
    flex-shrink: 0;
    width: 56px;
    height: 84px;
    border-radius: $radius-sm;
    object-fit: cover;
    background: $bg-poster;

    &--fallback {
      border-radius: $radius-sm;
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    color: $white;
    font-family: $font-heading;
    font-size: 0.9rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__character {
    color: $text-secondary;
    font-size: 0.82rem;
    line-height: 1.35;
  }
}
</style>
