<script setup lang="ts">
/**
 * Home pública (landing) do Cinemaratona. As duas listas de filmes vêm dos mesmos endpoints
 * do frontend antigo (TMDB /movie/popular e /movie/top_rated, região BR), pela API.
 */
import type { Movie } from '~/types/movie'

const { t, locale } = useI18n()
const gql = useGraphql()
const movieListPath = useMovieListPath()

type HomeMovie = Omit<Movie, 'runtime'>

/** Card da home: os dados vêm da própria lista do TMDB (sem duração). */
const toMovie = (m: HomeMovie): Movie => ({ ...m, runtime: null })

// Títulos e sinopses mudam com o idioma: a chave inclui o locale.
const { data, status } = await useAsyncData(
  () => `home-movies:${locale.value}`,
  async () => {
    const res = await gql<{ popular: HomeMovie[], topRated: HomeMovie[] }>(
      `query HomeMovies {
        popular: homeMovies(list: POPULAR) { id title overview release_date poster_path vote_average genres { id name } }
        topRated: homeMovies(list: TOP_RATED) { id title overview release_date poster_path vote_average genres { id name } }
      }`,
    )
    return {
      popular: (res.data?.popular ?? []).map(toMovie),
      topRated: (res.data?.topRated ?? []).map(toMovie),
    }
  },
  { default: () => ({ popular: [], topRated: [] }) },
)

const loading = computed(() => status.value === 'pending')

useSeoMeta({
  ogTitle: () => `Cinemaratona — ${t('meta.tagline')}`,
  ogDescription: () => t('meta.description'),
  ogImage: '/images/hero-cinema.jpg',
})
</script>

<template>
  <div>
    <HeroSection />
    <FeaturesSection />
    <MovieSection
      id="em-alta"
      :title="t('home.trending')"
      :movies="data.popular"
      badge="rating"
      :loading="loading"
      :view-all-to="movieListPath({ lista: 'em-alta' })"
    />
    <MovieSection
      id="preferidos"
      :title="t('home.topRated')"
      :movies="data.topRated"
      badge="rating"
      :loading="loading"
      :view-all-to="movieListPath({ lista: 'melhores' })"
    />
    <TestimonialsSection />
  </div>
</template>
