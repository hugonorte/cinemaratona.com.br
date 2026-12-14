<script setup lang="ts">
/** Indicador dos passos da Dica rápida (1 Gênero → 2 Streaming → 3 Resultado). */
defineProps<{ current: 1 | 2 | 3 }>()
const { t } = useI18n()
const steps = computed(() => [t('quickTip.steps.genre'), t('quickTip.steps.streaming'), t('quickTip.steps.results')])
</script>

<template>
  <ol class="quick-tip-steps" :aria-label="t('quickTip.steps.label')">
    <li
      v-for="(label, i) in steps"
      :key="label"
      class="quick-tip-steps__step"
      :class="{
        'quick-tip-steps__step--done': i + 1 < current,
        'quick-tip-steps__step--current': i + 1 === current,
      }"
      :aria-current="i + 1 === current ? 'step' : undefined"
    >
      <span class="quick-tip-steps__number">
        <BaseIcon v-if="i + 1 < current" name="check" :size="14" />
        <template v-else>{{ i + 1 }}</template>
      </span>
      <span class="quick-tip-steps__label">{{ label }}</span>
    </li>
  </ol>
</template>

<style lang="scss" scoped>
.quick-tip-steps {
  display: flex;
  gap: 8px;

  &__step {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: $text-muted;
    font-size: 0.75rem;
    font-weight: 600;
    text-align: center;

    @include mq(sm) {
      flex-direction: row;
      justify-content: center;
      gap: 10px;
      font-size: 0.85rem;
    }

    // Linha entre os passos.
    & + &::before {
      content: '';
      display: none;

      @include mq(sm) {
        display: block;
        flex: 1;
        max-width: 60px;
        height: 1px;
        margin-right: 6px;
        background: $border-strong;
      }
    }

    &--done {
      color: $text-secondary;
    }

    &--current {
      color: $white;
    }
  }

  &__number {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 1px solid $border-strong;
    border-radius: 50%;
    font-family: $font-heading;
    font-size: 0.85rem;
  }

  &__step--done &__number {
    border-color: rgba(229, 25, 35, 0.55);
    color: $red-bright;
  }

  &__step--current &__number {
    border-color: $red-primary;
    background: $gradient-button;
    color: $white;
    box-shadow: 0 0 16px $red-glow;
  }
}
</style>
