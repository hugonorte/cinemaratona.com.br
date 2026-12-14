<script setup lang="ts">
/**
 * Busca geral de filmes no cabeçalho: o ícone abre uma barra logo abaixo do header com o campo
 * "Buscar Filme"; cada resultado leva à página do filme. Fecha com Esc, clique fora, o botão
 * de novo ou ao navegar. Abrir a busca fecha o menu mobile (e vice-versa).
 */
const { t } = useI18n()
const route = useRoute()
const moviePath = useMoviePath()
const search = useMovieSearch()
const drawerOpen = useState('ui:drawer:open', () => false)

const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)
const { open, toggle, close } = useDropdown(root)

watch(open, async (isOpen) => {
  if (isOpen) {
    drawerOpen.value = false
    await nextTick()
    input.value?.focus()
  }
  else {
    search.reset()
  }
})
watch(drawerOpen, (isOpen) => {
  if (isOpen) close()
})
watch(() => route.fullPath, () => close())

function onEscape() {
  close()
  button.value?.focus()
}
</script>

<template>
  <div ref="root" class="header-search" @keydown.esc="onEscape">
    <button
      ref="button"
      type="button"
      class="header-search__toggle"
      :class="{ 'header-search__toggle--open': open }"
      :aria-label="open ? t('search.close') : t('search.open')"
      :aria-expanded="open"
      aria-controls="header-search-panel"
      data-cy="header-search-toggle"
      @click="toggle"
    >
      <BaseIcon :name="open ? 'close' : 'search'" :size="20" />
    </button>

    <Transition name="header-search-panel">
      <div v-show="open" id="header-search-panel" class="header-search__panel" role="search">
        <div class="container header-search__inner">
          <label class="header-search__field" for="header-search-input">
            <span class="header-search__sr">{{ t('search.label') }}</span>
            <BaseIcon name="search" :size="18" class="header-search__icon" />
            <input
              id="header-search-input"
              ref="input"
              v-model="search.query.value"
              class="header-search__input"
              type="search"
              autocomplete="off"
              :placeholder="t('search.label')"
              data-cy="header-search-input"
            >
          </label>

          <div v-if="!search.tooShort.value" class="header-search__results" aria-live="polite" data-cy="header-search-results">
            <p v-if="search.failed.value" class="header-search__message" role="alert">
              {{ t('errors.TMDB_UNAVAILABLE') }}
            </p>
            <p v-else-if="search.loading.value && search.results.value.length === 0" class="header-search__message">
              {{ t('search.loading') }}
            </p>
            <p v-else-if="search.searched.value && search.results.value.length === 0" class="header-search__message">
              {{ t('search.noResults', { query: search.searched.value }) }}
            </p>

            <ul v-if="search.results.value.length" class="header-search__list">
              <li v-for="movie in search.results.value" :key="movie.id">
                <NuxtLink :to="moviePath(movie.id)" class="header-search__item" :data-cy="`header-search-result-${movie.id}`">
                  <span class="header-search__poster">
                    <MoviePoster :path="movie.poster_path" :title="movie.title" size="w185" />
                  </span>
                  <span class="header-search__info">
                    <strong class="header-search__title">{{ movie.title }}</strong>
                    <span class="header-search__meta">
                      {{ [releaseYear(movie.release_date), movie.original_title !== movie.title ? movie.original_title : null].filter(Boolean).join(' • ') }}
                    </span>
                  </span>
                  <BaseIcon name="chevron-right" :size="16" class="header-search__chevron" />
                </NuxtLink>
              </li>
            </ul>

            <div v-if="search.hasMore.value" class="header-search__more">
              <BaseButton variant="outline" :loading="search.loading.value" @click="search.loadMore">
                {{ t('profile.loadMore') }}
              </BaseButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style lang="scss" scoped>
.header-search {
  &__toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border: 1px solid $border-subtle;
    border-radius: 8px;
    color: $white;
    transition:
      border-color $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &--open {
      border-color: $border-hover;
      color: $red-bright;
    }
  }

  // Barra logo abaixo do cabeçalho (o header é o elemento posicionado), largura total.
  &__panel {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: $z-drawer;
    border-bottom: 1px solid $border-subtle;
    background: rgba(10, 8, 12, 0.98);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
  }

  &__inner {
    max-width: 760px;
    padding-top: 14px;
    padding-bottom: 16px;
  }

  &__field {
    position: relative;
    display: block;
  }

  &__sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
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
    font-size: 1rem;

    &::placeholder {
      color: $text-muted;
    }

    &::-webkit-search-cancel-button {
      appearance: none;
    }

    &:focus {
      border-color: $red-primary;
      outline: none;
    }
  }

  // Resultados com rolagem própria: a barra nunca passa da altura da tela.
  &__results {
    max-height: calc(100dvh - #{$header-height} - 110px);
    margin-top: 12px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-color: rgba(229, 25, 35, 0.5) transparent;
    scrollbar-width: thin;

    @include mq(md) {
      max-height: calc(100dvh - #{$header-height-md} - 140px);
    }
  }

  &__message {
    padding: 14px 4px;
    color: $text-muted;
    font-size: 0.9rem;
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: $radius-sm;
    transition: background $transition;

    @include hover {
      background: $bg-card-hover;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: -2px;
    }
  }

  &__poster {
    flex-shrink: 0;
    width: 40px;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border-radius: 4px;
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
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

  &__chevron {
    flex-shrink: 0;
    color: $text-muted;
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: 10px;
  }
}

.header-search-panel-enter-active,
.header-search-panel-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.25s $ease-out;

  @include reduced-motion {
    transition: none;
  }
}

.header-search-panel-enter-from,
.header-search-panel-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
