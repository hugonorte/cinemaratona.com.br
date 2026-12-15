<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Movie } from '~/types/movie'

/** Seção com título à esquerda, link "ver todos" opcional e a grade de filmes. */
withDefaults(defineProps<{
  id: string
  title: string
  movies: Movie[]
  badge?: 'rating' | 'release' | 'none'
  loading?: boolean
  viewAllTo?: RouteLocationRaw
  /** Texto do link (padrão: "Ver todos"). */
  viewAllLabel?: string
  emptyText?: string
  /** Total da lista, exibido em pílula ao lado do título (a partir de sm). */
  count?: number | null
  singleRow?: boolean
}>(), { badge: 'rating', loading: false, viewAllTo: undefined, viewAllLabel: undefined, emptyText: undefined, count: null, singleRow: false })
</script>

<template>
  <section :id="id" v-reveal class="movie-section" :aria-labelledby="`${id}-title`">
    <div class="container">
      <div class="movie-section__header">
        <SectionHeading :id="`${id}-title`" align="left">
          {{ title }}
          <span v-if="count != null && !loading" class="movie-section__count">{{ count }}</span>
        </SectionHeading>
        <NuxtLink v-if="viewAllTo" :to="viewAllTo" class="movie-section__view-all" :data-cy="`${id}-view-all`">
          {{ viewAllLabel ?? $t('common.viewAll') }}
          <BaseIcon name="chevron-right" :size="15" />
        </NuxtLink>
      </div>

      <p v-if="!loading && movies.length === 0" class="movie-section__empty">
        {{ emptyText ?? $t('movie.emptySection') }}
      </p>
      <MovieGrid v-else :movies="movies" :badge="badge" :loading="loading" :single-row="singleRow" />
    </div>
  </section>
</template>

<style lang="scss" scoped>
.movie-section {
  padding: 28px 0 32px;

  @include mq(md) {
    padding: 36px 0 44px;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;

    @include mq(md) {
      margin-bottom: 24px;
    }
  }

  &__view-all {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
    padding: 8px 0 2px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.25);
    color: $text-secondary;
    font-size: 0.9rem;
    font-weight: 500;
    transition:
      color $transition,
      border-color $transition;

    :deep(.base-icon) {
      color: $red-primary;
      transition: transform $transition;
    }

    @include hover {
      color: $white;
      border-color: $red-primary;

      :deep(.base-icon) {
        transform: translateX(3px);
      }
    }
  }

  &__count {
    display: none;
    padding: 2px 10px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.05);
    color: $text-muted;
    font-family: $font-body;
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0;

    @include mq(sm) {
      display: inline-block;
    }
  }

  &__empty {
    padding: 40px 20px;
    border: 1px dashed rgba(255, 255, 255, 0.14);
    border-radius: $radius-md;
    color: $text-secondary;
    font-size: 0.92rem;
    text-align: center;
  }
}
</style>
