<script setup lang="ts">
/**
 * Dica rápida (/dica-rapida), passo a passo: 1) gênero, 2) streaming, 3) filmes do gênero no
 * streaming (assinatura, Brasil) com nota a partir de 8 no TMDB. As escolhas ficam na URL
 * (?genero=&streaming=): o "voltar" do navegador volta um passo e o resultado pode ser
 * compartilhado. "Fazer nova busca" recomeça do passo 1.
 */
import { QUICK_TIP_PROVIDERS } from '../../layers/api/server/lib/streaming'
import type { MovieSearchResult } from '~/composables/useMovieSearch'

const { t, locale } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const gql = useGraphql()

const baseUrl = String((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl ?? 'https://cinemaratona.com.br').replace(/\/$/, '')
const quickTipOgImage = `${baseUrl}/images/og-quick-tip.jpg`

useSeoMeta({
  title: () => t('quickTip.seoTitle'),
  ogTitle: () => `${t('quickTip.seoTitle')} — Cinemaratona`,
  description: () => t('quickTip.seoDescription'),
  ogDescription: () => t('quickTip.seoDescription'),
  ogImage: quickTipOgImage,
  ogImageAlt: () => t('quickTip.seoTitle'),
  twitterImage: quickTipOgImage,
})

const { data: genres, status: genresStatus } = await useAsyncData(
  () => `quick-tip:genres:${locale.value}`,
  async () => (await gql<{ movieGenres: { id: string, name: string }[] }>('{ movieGenres { id name } }')).data?.movieGenres ?? null,
)

const providers = QUICK_TIP_PROVIDERS.map(p => ({ id: String(p.id), name: p.name, logo: streamingLogo(String(p.id)) }))

// Escolhas válidas vindas da URL.
const genreId = computed(() => {
  const value = String(route.query.genero ?? '')
  return genres.value?.some(g => g.id === value) ? value : null
})
const providerId = computed(() => {
  const value = String(route.query.streaming ?? '')
  return providers.some(p => p.id === value) ? value : null
})
const genre = computed(() => genres.value?.find(g => g.id === genreId.value) ?? null)
const provider = computed(() => providers.find(p => p.id === providerId.value) ?? null)
const step = computed<1 | 2 | 3>(() => (!genreId.value ? 1 : !providerId.value ? 2 : 3))

const { data: results, status: resultsStatus } = await useAsyncData(
  () => `quick-tip:${genreId.value}:${providerId.value}:${locale.value}`,
  async () => {
    if (!genreId.value || !providerId.value) return null
    const res = await gql<{ quickTip: { results: MovieSearchResult[] } }>(
      `query QuickTip($genre: ID!, $provider: ID!) {
        quickTip(genre_id: $genre, provider_id: $provider) { results { id title original_title release_date poster_path vote_average } }
      }`,
      { genre: genreId.value, provider: providerId.value },
    )
    return res.data?.quickTip.results ?? null
  },
)

const searching = computed(() => resultsStatus.value === 'pending')
const failed = computed(() => step.value === 3 && resultsStatus.value !== 'pending' && results.value == null)

const base = computed(() => localePath('/dica-rapida'))
const chooseGenre = (id: string) => navigateTo({ path: base.value, query: { genero: id } })
const chooseProvider = (id: string) => navigateTo({ path: base.value, query: { genero: genreId.value!, streaming: id } })
const restart = () => navigateTo(base.value)
</script>

<template>
  <section class="quick-tip" aria-labelledby="quick-tip-title">
    <div class="container quick-tip__inner">
      <header class="quick-tip__header">
        <h1 id="quick-tip-title" class="quick-tip__title">
          {{ t('quickTip.title') }}
        </h1>
        <p class="quick-tip__subtitle">
          {{ t('quickTip.subtitle') }}
        </p>
      </header>

      <QuickTipSteps class="quick-tip__steps" :current="step" />

      <!-- Passo 1: gênero -->
      <div v-if="step === 1" class="quick-tip__panel" data-cy="quick-tip-step-genre">
        <h2 class="quick-tip__question">
          {{ t('quickTip.genreQuestion') }}
        </h2>
        <p v-if="genresStatus === 'success' && !genres" class="quick-tip__message" role="alert">
          {{ t('errors.INTERNAL_SERVER_ERROR') }}
        </p>
        <ul v-else class="quick-tip__chips">
          <li v-for="g in genres ?? []" :key="g.id">
            <button type="button" class="quick-tip__chip" :data-cy="`quick-tip-genre-${g.id}`" @click="chooseGenre(g.id)">
              {{ g.name }}
            </button>
          </li>
        </ul>
      </div>

      <!-- Passo 2: streaming -->
      <div v-else-if="step === 2" class="quick-tip__panel" data-cy="quick-tip-step-streaming">
        <h2 class="quick-tip__question">
          {{ t('quickTip.streamingQuestion') }}
        </h2>
        <p class="quick-tip__choice">
          {{ t('quickTip.chosenGenre') }} <strong>{{ genre?.name }}</strong>
        </p>
        <ul class="quick-tip__providers">
          <li v-for="p in providers" :key="p.id">
            <button
              type="button"
              class="quick-tip__provider"
              :aria-label="p.name"
              :data-cy="`quick-tip-provider-${p.id}`"
              @click="chooseProvider(p.id)"
            >
              <img v-if="p.logo" :src="p.logo" alt="" class="quick-tip__provider-logo" width="110" height="40">
              <span v-else class="quick-tip__provider-name">{{ p.name }}</span>
            </button>
          </li>
        </ul>
        <NuxtLink :to="base" class="quick-tip__back">
          <BaseIcon name="arrow-up" :size="14" class="quick-tip__back-icon" />
          {{ t('quickTip.changeGenre') }}
        </NuxtLink>
      </div>

      <!-- Passo 3: resultado -->
      <div v-else class="quick-tip__panel" data-cy="quick-tip-results">
        <h2 class="quick-tip__question">
          {{ t('quickTip.resultsTitle', { genre: genre?.name ?? '', streaming: provider?.name ?? '' }) }}
        </h2>
        <p class="quick-tip__rule">
          {{ t('quickTip.rule') }}
        </p>

        <ol v-if="searching" class="quick-tip__grid" aria-hidden="true">
          <li v-for="i in 6" :key="i" class="quick-tip__skeleton" />
        </ol>
        <p v-else-if="failed" class="quick-tip__message" role="alert">
          {{ t('errors.TMDB_UNAVAILABLE') }}
        </p>
        <div v-else-if="results && results.length === 0" class="quick-tip__empty" data-cy="quick-tip-empty">
          <BaseIcon name="search" :size="30" class="quick-tip__empty-icon" />
          <p>{{ t('quickTip.noResults', { genre: genre?.name ?? '', streaming: provider?.name ?? '' }) }}</p>
        </div>
        <ol v-else class="quick-tip__grid">
          <QuickTipResultCard v-for="movie in results ?? []" :key="movie.id" :movie="movie" />
        </ol>

        <div class="quick-tip__restart">
          <BaseButton size="lg" data-cy="quick-tip-restart" @click="restart">
            {{ t('quickTip.restart') }}
          </BaseButton>
        </div>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.quick-tip {
  padding: 28px 0 56px;

  @include mq(md) {
    padding: 44px 0 72px;
  }

  &__inner {
    max-width: 960px;
  }

  &__header {
    margin-bottom: 24px;
    text-align: center;
  }

  &__title {
    @include heading-caps(1.5rem, 2.1rem);
  }

  &__subtitle {
    max-width: 560px;
    margin: 8px auto 0;
    color: $text-secondary;
    font-size: 0.95rem;
    line-height: 1.5;
  }

  &__steps {
    margin-bottom: 28px;
  }

  &__panel {
    padding: 22px 16px;
    border: 1px solid $border-subtle;
    border-radius: $radius-lg;
    background: $bg-elevated;

    @include mq(sm) {
      padding: 28px;
    }
  }

  &__question {
    margin-bottom: 18px;
    font-family: $font-heading;
    font-size: 1.1rem;
    font-weight: 700;
    text-align: center;

    @include mq(sm) {
      font-size: 1.25rem;
    }
  }

  &__choice,
  &__rule {
    margin: -8px 0 18px;
    color: $text-secondary;
    font-size: 0.88rem;
    text-align: center;
  }

  &__message {
    color: $text-secondary;
    text-align: center;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }

  &__chip {
    min-height: 44px;
    padding: 10px 18px;
    border: 1px solid $border-strong;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.03);
    color: $text-primary;
    font-size: 0.92rem;
    font-weight: 600;
    transition:
      border-color $transition,
      background $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
      background: rgba(229, 25, 35, 0.15);
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }
  }

  // Mobile: 2 colunas; sm: 3; md: 4.
  &__providers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;

    @include mq(sm) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @include mq(md) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  // Ficha clara: os logos oficiais (preto, azul) precisam de fundo claro.
  &__provider {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 76px;
    padding: 12px;
    border: 2px solid transparent;
    border-radius: $radius-md;
    background: $text-primary;
    color: $ink;
    transition:
      transform $transition,
      box-shadow $transition,
      border-color $transition;

    @include hover {
      border-color: $red-primary;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.55), 0 0 18px rgba(229, 25, 35, 0.35);
      transform: translateY(-2px);
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 3px;
    }

    @include reduced-motion {
      transition: none;

      &:hover {
        transform: none;
      }
    }
  }

  &__provider-logo {
    width: auto;
    max-width: 110px;
    height: auto;
    max-height: 40px;
    object-fit: contain;
  }

  &__provider-name {
    font-weight: 700;
  }

  &__back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    margin-top: 18px;
    color: $text-secondary;
    font-size: 0.88rem;

    @include hover {
      color: $white;
    }
  }

  &__back-icon {
    transform: rotate(-90deg);
  }

  // Mobile: 2 colunas; sm: 3; md: 4.
  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 14px;

    @include mq(sm) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @include mq(md) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 22px 18px;
    }
  }

  &__skeleton {
    aspect-ratio: 2 / 3;
    border-radius: $radius-md;
    background: linear-gradient(90deg, $bg-card 0%, $bg-card-hover 50%, $bg-card 100%) 0 0 / 200% 100%;
    animation: quick-tip-shimmer 1.4s ease-in-out infinite;

    @include reduced-motion {
      animation: none;
    }
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 28px 12px;
    border: 1px dashed $border-strong;
    border-radius: $radius-md;
    color: $text-secondary;
    text-align: center;
  }

  &__empty-icon {
    color: $text-muted;
  }

  &__restart {
    display: flex;
    justify-content: center;
    margin-top: 28px;
  }
}

@keyframes quick-tip-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: -100% 0;
  }
}
</style>
