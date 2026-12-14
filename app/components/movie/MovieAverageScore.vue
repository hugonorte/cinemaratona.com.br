<script setup lang="ts">
/**
 * "Nota média" do filme, colorida pela faixa (scoreTier): ≥ 9 verde, ≥ 7 azul, ≥ 5 amarelo,
 * < 5 vermelho. Hoje é a média do TMDB (0–10); quando houver avaliações suficientes no
 * Cinemaratona, este componente passará a receber a média dos usuários do site.
 */
const props = defineProps<{ value: number | null }>()
const { locale } = useI18n()

const score = computed(() => formatVote(props.value, locale.value))
const tier = computed(() => (score.value && props.value != null ? scoreTier(props.value) : null))
</script>

<template>
  <div class="movie-average-score">
    <span
      v-if="score && tier"
      class="movie-average-score__value"
      :class="`movie-average-score__value--${tier}`"
      :data-tier="tier"
      data-cy="movie-average"
    >{{ score }}</span>
    <span v-else class="movie-average-score__value movie-average-score__value--empty">–</span>
  </div>
</template>

<style lang="scss" scoped>
.movie-average-score {
  display: flex;

  &__value {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 64px;
    height: 64px;
    padding: 0 12px;
    border: 1px solid $border-strong;
    border-radius: $radius-md;
    font-family: $font-heading;
    font-size: 1.6rem;
    font-weight: 800;

    // Uma variação por faixa: borda, fundo suave e brilho na cor da faixa.
    @each $tier, $color in $score-colors {
      &--#{$tier} {
        border-color: rgba($color, 0.55);
        background: rgba($color, 0.14);
        color: $color;
        text-shadow: 0 0 16px rgba($color, 0.35);
      }
    }

    &--empty {
      background: rgba(255, 255, 255, 0.03);
      color: $text-muted;
    }
  }
}
</style>
