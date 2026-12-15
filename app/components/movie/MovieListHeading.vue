<script setup lang="ts">
/** Título da listagem (/filmes) e, abaixo dele, os demais critérios como etiquetas. */
defineProps<{ title: string, chips: Array<{ key: string, label: string }> }>()
</script>

<template>
  <header class="movie-list-heading">
    <h1 class="movie-list-heading__title" data-cy="movie-list-title">
      {{ title }}
    </h1>
    <ul v-if="chips.length" class="movie-list-heading__chips" data-cy="movie-list-chips">
      <li v-for="chip in chips" :key="chip.key" class="movie-list-heading__chip">
        {{ chip.label }}
      </li>
    </ul>
  </header>
</template>

<style lang="scss" scoped>
.movie-list-heading {
  margin-bottom: 22px;

  @include mq(md) {
    margin-bottom: 28px;
  }

  &__title {
    color: $white;
    font-family: $font-heading;
    font-size: clamp(1.4rem, 4vw, 2.1rem);
    font-weight: 800;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }

  &__chip {
    padding: 5px 12px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.04);
    color: $text-secondary;
    font-size: 0.8rem;
  }
}
</style>
