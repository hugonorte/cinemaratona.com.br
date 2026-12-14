<script setup lang="ts">
/**
 * Modal "Adicionar filmes": campo de busca e, em cada resultado, o botão "Adicionar ao ranking".
 * Filmes já no ranking aparecem marcados. Fica aberto para adicionar vários de uma vez.
 */
import type { MovieSearchResult } from '~/composables/useMovieSearch'

const props = defineProps<{
  open: boolean
  /** IDs (TMDB) que já estão no ranking. */
  rankedIds: Set<string>
  full: boolean
  add: (movie: { id: string, title: string }) => Promise<boolean>
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const search = useMovieSearch()
const adding = ref<string | null>(null)
const max = RANKING_MAX

watch(() => props.open, (open) => {
  if (!open) search.reset()
})

async function onAdd(movie: MovieSearchResult) {
  adding.value = movie.id
  try {
    await props.add(movie)
  }
  finally {
    adding.value = null
  }
}
</script>

<template>
  <BaseModal :open="open" size="md" labelledby="ranking-search-title" @close="emit('close')">
    <div class="ranking-search" data-cy="ranking-search">
      <h2 id="ranking-search-title" class="ranking-search__title">
        {{ t('profile.ranking.search.title') }}
      </h2>
      <p class="ranking-search__count">
        {{ t('profile.ranking.count', { n: rankedIds.size, max }) }}
      </p>

      <label class="ranking-search__field" for="ranking-search-input">
        <span class="ranking-search__label">{{ t('profile.ranking.search.label') }}</span>
        <span class="ranking-search__input-wrap">
          <BaseIcon name="search" :size="18" class="ranking-search__icon" />
          <input
            id="ranking-search-input"
            v-model="search.query.value"
            class="ranking-search__input"
            type="search"
            autocomplete="off"
            :placeholder="t('profile.ranking.search.placeholder')"
            data-cy="ranking-search-input"
          >
        </span>
      </label>

      <p v-if="full" class="ranking-search__notice" role="status">
        {{ t('profile.ranking.full') }}
      </p>

      <div class="ranking-search__results" aria-live="polite">
        <p v-if="search.tooShort.value" class="ranking-search__message">
          {{ t('profile.ranking.search.hint') }}
        </p>
        <p v-else-if="search.failed.value" class="ranking-search__message" role="alert">
          {{ t('errors.TMDB_UNAVAILABLE') }}
        </p>
        <p v-else-if="search.loading.value && search.results.value.length === 0" class="ranking-search__message">
          {{ t('profile.ranking.search.loading') }}
        </p>
        <p v-else-if="search.searched.value && search.results.value.length === 0" class="ranking-search__message">
          {{ t('profile.ranking.search.noResults', { query: search.searched.value }) }}
        </p>

        <ul v-if="search.results.value.length" class="ranking-search__list">
          <li v-for="movie in search.results.value" :key="movie.id" class="ranking-search__item" data-cy="ranking-search-result">
            <div class="ranking-search__poster">
              <MoviePoster :path="movie.poster_path" :title="movie.title" size="w185" />
            </div>
            <div class="ranking-search__info">
              <strong class="ranking-search__movie">{{ movie.title }}</strong>
              <span class="ranking-search__meta">
                {{ [releaseYear(movie.release_date), movie.original_title !== movie.title ? movie.original_title : null].filter(Boolean).join(' • ') }}
              </span>
            </div>
            <BaseButton
              v-if="rankedIds.has(movie.id)"
              variant="outline"
              class="ranking-search__cta ranking-search__cta--done"
              disabled
              data-cy="ranking-added"
            >
              <BaseIcon name="check" :size="15" />
              {{ t('profile.ranking.search.added') }}
            </BaseButton>
            <BaseButton
              v-else
              class="ranking-search__cta"
              :loading="adding === movie.id"
              :disabled="full || (adding !== null && adding !== movie.id)"
              data-cy="ranking-add"
              @click="onAdd(movie)"
            >
              <BaseIcon name="plus" :size="15" />
              {{ t('profile.ranking.search.add') }}
            </BaseButton>
          </li>
        </ul>

        <div v-if="search.hasMore.value" class="ranking-search__more">
          <BaseButton variant="outline" :loading="search.loading.value" @click="search.loadMore">
            {{ t('profile.loadMore') }}
          </BaseButton>
        </div>
      </div>
    </div>
  </BaseModal>
</template>

<style lang="scss" scoped>
.ranking-search {
  &__title {
    padding-right: 36px;
    font-family: $font-heading;
    font-size: 1.2rem;
    font-weight: 700;
  }

  &__count {
    margin: 4px 0 16px;
    color: $text-muted;
    font-size: 0.82rem;
  }

  &__label {
    display: block;
    margin-bottom: 6px;
    color: $text-secondary;
    font-size: 0.8rem;
    font-weight: 600;
  }

  &__input-wrap {
    position: relative;
    display: block;
  }

  &__icon {
    position: absolute;
    top: 50%;
    left: 14px;
    color: $text-muted;
    transform: translateY(-50%);
    pointer-events: none;
  }

  &__input {
    width: 100%;
    min-height: 48px;
    padding: 10px 14px 10px 42px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: $bg-card;
    color: $white;
    font: inherit;
    font-size: 0.95rem;

    &::placeholder {
      color: $text-muted;
    }

    // Esconde o "x" nativo (azul) do campo de busca, fora do design.
    &::-webkit-search-cancel-button {
      appearance: none;
    }

    &:focus {
      border-color: $red-primary;
      outline: none;
    }
  }

  &__notice {
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid rgba(255, 204, 0, 0.35);
    border-radius: $radius-sm;
    background: $gold-soft;
    color: $gold;
    font-size: 0.85rem;
  }

  &__results {
    margin-top: 16px;
  }

  &__message {
    padding: 18px 8px;
    color: $text-muted;
    font-size: 0.9rem;
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  // Mobile: pôster + texto em cima, botão embaixo ocupando a linha; sm: tudo numa linha.
  &__item {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    align-items: center;
    gap: 10px 12px;
    padding: 10px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: $bg-card;

    @include mq(sm) {
      grid-template-columns: 48px minmax(0, 1fr) auto;
    }
  }

  &__poster {
    width: 48px;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border-radius: $radius-sm;
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__movie {
    color: $white;
    font-family: $font-heading;
    font-size: 0.92rem;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  &__meta {
    color: $text-muted;
    font-size: 0.78rem;
  }

  &__cta {
    grid-column: 1 / -1;
    white-space: nowrap;

    @include mq(sm) {
      grid-column: auto;
    }

    &--done {
      color: $text-secondary;
    }
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: 14px;
  }
}
</style>
