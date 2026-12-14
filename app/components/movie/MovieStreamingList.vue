<script setup lang="ts">
import type { MovieStreaming } from '~/types/movie'

/** "Disponível em" da página do filme: streamings do Brasil (assinatura) com o logo do serviço. */
defineProps<{ streaming: MovieStreaming | null }>()
const { t } = useI18n()
</script>

<template>
  <section class="movie-streaming-list" aria-labelledby="movie-streaming-title" data-cy="movie-streaming">
    <h2 id="movie-streaming-title" class="movie-streaming-list__label">
      {{ t('moviePage.streaming.title') }}
    </h2>

    <p v-if="!streaming" class="movie-streaming-list__empty">
      {{ t('moviePage.streaming.unavailable') }}
    </p>
    <p v-else-if="streaming.providers.length === 0" class="movie-streaming-list__empty" data-cy="movie-streaming-empty">
      {{ t('moviePage.streaming.none') }}
    </p>
    <template v-else>
      <StreamingLogos :providers="streaming.providers" />
      <p class="movie-streaming-list__source">
        {{ t('moviePage.streaming.source') }}
      </p>
    </template>
  </section>
</template>

<style lang="scss" scoped>
.movie-streaming-list {
  &__label {
    margin-bottom: 10px;
    color: $red-bright;
    font-family: $font-heading;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &__empty {
    color: $text-muted;
    font-size: 0.9rem;
  }

  &__source {
    margin-top: 8px;
    color: $text-muted;
    font-size: 0.72rem;
  }
}
</style>
