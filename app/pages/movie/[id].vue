<script setup lang="ts">
/**
 * Página do filme (/movie/{id do TMDB}). Dados do MySQL (o TMDB só é chamado se o filme ou os
 * créditos faltarem), no idioma da URL. Renderizada no servidor, inclusive o que o usuário
 * logado já fez com o filme (assistido, favorito, lista, nota).
 */
import { MOVIE_DETAILS_FIELDS } from '~/types/movie'
import type { MovieDetails } from '~/types/movie'

const route = useRoute()
const { t, locale } = useI18n()
const gql = useGraphql()
const tmdbImage = useTmdbImage()

const id = computed(() => String(route.params.id ?? ''))
if (!/^\d{1,15}$/.test(id.value)) {
  throw createError({ statusCode: 404, statusMessage: t('moviePage.notFound'), fatal: true })
}

const { data: movie, error } = await useAsyncData(
  () => `movie-page:${id.value}:${locale.value}`,
  async () => {
    const res = await gql<{ movie: MovieDetails }>(`query MoviePage($id: ID!) { movie(id: $id) { ${MOVIE_DETAILS_FIELDS} } }`, { id: id.value })
    if (res.data?.movie) return res.data.movie
    const code = res.errors[0]?.extensions?.code
    throw createError({
      statusCode: code === 'NOT_FOUND' || code === 'BAD_USER_INPUT' ? 404 : code === 'TMDB_UNAVAILABLE' ? 503 : 500,
      statusMessage: code === 'NOT_FOUND' || code === 'BAD_USER_INPUT' ? t('moviePage.notFound') : t(`errors.${code ?? 'INTERNAL_SERVER_ERROR'}`),
    })
  },
)
if (error.value) throw createError({ ...error.value, fatal: true })

const user = useMovieUserState(movie)
const reviewOpen = useState('ui:reviewModal:open', () => false)
const recommendOpen = useState('ui:recommendModal:open', () => false)
onBeforeUnmount(() => {
  reviewOpen.value = false
  recommendOpen.value = false
})

const year = computed(() => releaseYear(movie.value?.release_date))
const heading = computed(() => (movie.value ? (year.value ? `${movie.value.title} (${year.value})` : movie.value.title) : ''))
const seoTitle = computed(() => (heading.value ? t('movie.seoTitle', { title: heading.value }) : ''))
const seoDescription = computed(() => {
  if (!heading.value) return undefined
  const providers = movie.value?.streaming_br?.providers?.slice(0, 3).map(p => p.name) ?? []
  const lead = providers.length > 0
    ? t('movie.seoDescriptionWithProviders', { title: heading.value, providers: providers.join(', ') })
    : t('movie.seoDescriptionDefault', { title: heading.value })
  return formatMetaDescription(lead, movie.value?.overview)
})
const baseUrl = String((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl ?? 'https://cinemaratona.com.br').replace(/\/$/, '')
const defaultOgImage = `${baseUrl}/images/og-default.jpg`
const backdrop = computed(() => tmdbImage(movie.value?.backdrop_path, 'w780'))
const movieOgImage = computed(() =>
  tmdbImage(movie.value?.backdrop_path, 'w1280')
  ?? tmdbImage(movie.value?.poster_path, 'w500')
  ?? defaultOgImage,
)

useSeoMeta({
  title: () => seoTitle.value,
  description: () => seoDescription.value,
  ogTitle: () => (seoTitle.value ? `${seoTitle.value} — Cinemaratona` : undefined),
  ogDescription: () => seoDescription.value,
  ogImage: () => movieOgImage.value,
  ogImageWidth: () => (movie.value?.backdrop_path ? 1280 : movie.value?.poster_path ? 500 : 1200),
  ogImageHeight: () => (movie.value?.backdrop_path ? 720 : movie.value?.poster_path ? 750 : 630),
  ogImageAlt: () => heading.value || 'Cinemaratona',
  ogType: 'video.movie',
  twitterImage: () => movieOgImage.value,
})

function openReview() {
  if (user.requireLogin('toast.loginToRate')) reviewOpen.value = true
}
</script>

<template>
  <article v-if="movie" class="movie-page" data-cy="movie-page">
    <div class="movie-page__backdrop" aria-hidden="true">
      <img v-if="backdrop" :src="backdrop" alt="" class="movie-page__backdrop-image" decoding="async">
    </div>

    <div class="container movie-page__inner">
      <h1 class="movie-page__title" data-cy="movie-title">
        {{ heading }}
      </h1>

      <div class="movie-page__grid">
        <aside class="movie-page__side">
          <div class="movie-page__poster">
            <MoviePoster :path="movie.poster_path" :title="movie.title" size="w500" eager />
          </div>
          <MovieActions
            :watched="user.state.value.watched"
            :favorite="user.state.value.favorite"
            :listed="user.state.value.listed"
            @watched="user.toggleWatched"
            @favorite="user.toggleFavorite"
            @listed="user.toggleListed"
            @recommend="recommendOpen = true"
          />
        </aside>

        <section class="movie-page__details" :aria-label="t('moviePage.details')">
          <h2 class="movie-page__label">
            {{ t('moviePage.average') }}
          </h2>
          <MovieAverageScore :value="movie.vote_average" />

          <button type="button" class="movie-page__rate" data-cy="open-review" @click="openReview">
            <BaseIcon name="star" :filled="Boolean(user.state.value.review)" :size="16" />
            <template v-if="user.state.value.review">
              {{ t('moviePage.yourRating', { n: user.state.value.review.rating }) }}
            </template>
            <template v-else>
              {{ t('moviePage.rateCta') }}
            </template>
          </button>

          <MovieStreamingList class="movie-page__streaming" :streaming="movie.streaming_br" />

          <MovieInfoList class="movie-page__info" :movie="movie" />

          <!-- Abaixo da data de lançamento (último item da ficha). -->
          <MovieRelated :key="movie.id" :movie-id="movie.id" />
        </section>

        <MovieCastList class="movie-page__cast" :cast="movie.credits?.cast ?? []" />
      </div>
    </div>

    <MovieReviewModal
      :open="reviewOpen"
      :title="heading"
      :current="user.state.value.review"
      :save="user.saveReview"
      @close="reviewOpen = false"
    />

    <MovieRecommendModal
      :open="recommendOpen"
      :movie="movie"
      @close="recommendOpen = false"
    />
  </article>
</template>

<style lang="scss" scoped>
.movie-page {
  position: relative;
  padding: 24px 0 48px;
  isolation: isolate;

  @include mq(md) {
    padding: 36px 0 64px;
  }

  // Fundo: imagem de fundo do filme, bem escurecida, só no topo da página.
  &__backdrop {
    position: absolute;
    inset: 0 0 auto;
    z-index: -1;
    height: 420px;
    overflow: hidden;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background:
        linear-gradient(180deg, rgba(7, 6, 8, 0.72) 0%, $bg-primary 100%),
        radial-gradient(circle at 20% 30%, rgba(229, 25, 35, 0.22) 0%, transparent 50%);
    }
  }

  &__backdrop-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: saturate(0.6) blur(2px);
  }

  &__title {
    margin-bottom: 24px;
    color: $white;
    font-family: $font-heading;
    font-size: clamp(1.5rem, 4vw, 2.3rem);
    font-weight: 800;
    line-height: 1.15;
    overflow-wrap: anywhere;

    @include mq(md) {
      margin-bottom: 32px;
    }
  }

  // Mobile: uma coluna. md: pôster + detalhes (elenco embaixo). lg: três colunas, como o design antigo.
  &__grid {
    display: grid;
    gap: 28px;

    @include mq(md) {
      grid-template-columns: 260px minmax(0, 1fr);
      gap: 32px;
    }

    @include mq(lg) {
      grid-template-columns: 280px minmax(0, 1fr) 300px;
      gap: 36px;
    }
  }

  &__side {
    display: grid;
    gap: 16px;
    width: 100%;
    max-width: 320px;
    margin: 0 auto;

    @include mq(md) {
      align-self: start;
      max-width: none;
      margin: 0;
    }
  }

  &__poster {
    aspect-ratio: 2 / 3;
    overflow: hidden;
    border: 1px solid $border-strong;
    border-radius: $radius-md;
    box-shadow:
      0 24px 48px rgba(0, 0, 0, 0.6),
      0 0 32px rgba(229, 25, 35, 0.18);
  }

  &__details {
    min-width: 0;
  }

  &__label {
    margin-bottom: 10px;
    color: $red-bright;
    font-family: $font-heading;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &__rate {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin: 18px 0 24px;
    padding: 10px 18px;
    border: 1px solid rgba(255, 204, 0, 0.45);
    border-radius: $radius-pill;
    background: rgba(255, 204, 0, 0.06);
    color: $gold;
    font-size: 0.9rem;
    font-weight: 600;
    text-align: left;
    transition:
      background $transition,
      border-color $transition;

    @include hover {
      border-color: $gold;
      background: $gold-soft;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }
  }

  &__streaming {
    margin-bottom: 28px;
  }

  &__cast {
    @include mq(md) {
      grid-column: 1 / -1;
    }

    @include mq(lg) {
      grid-column: auto;
    }
  }
}
</style>
