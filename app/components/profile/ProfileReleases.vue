<script setup lang="ts">
import type { Movie } from '~/types/movie'

/**
 * Lançamentos abaixo do feed do perfil: uma fileira de miniaturas (4 no celular, 3 no tablet,
 * 5 no desktop) e "Veja mais", que abre a lista completa (/filmes?lista=lancamentos).
 * Carrega no navegador, sem atrasar o perfil; some se o TMDB não trouxer nada.
 */
const { t, locale } = useI18n()
const gql = useGraphql()
const movieListPath = useMovieListPath()

const PREVIEW = 5

const { data: movies, status } = useAsyncData(
  () => `profile-releases:${locale.value}`,
  async () => {
    const res = await gql<{ movieList: { results: Omit<Movie, 'runtime'>[] } }>(
      `query ProfileReleases {
        movieList(filter: { list: NOW_PLAYING }) {
          results { id title overview release_date poster_path vote_average genres { id name } }
        }
      }`,
    )
    return (res.data?.movieList.results ?? []).slice(0, PREVIEW).map(m => ({ ...m, runtime: null }))
  },
  { server: false, lazy: true, default: () => [] as Movie[] },
)

const loading = computed(() => status.value === 'idle' || status.value === 'pending')
</script>

<template>
  <MovieSection
    v-if="loading || movies.length"
    id="profile-releases"
    :title="t('profile.releases.title')"
    :movies="movies"
    :loading="loading"
    single-row
    :view-all-to="movieListPath({ lista: 'lancamentos' })"
    :view-all-label="t('profile.releases.more')"
  />
</template>
