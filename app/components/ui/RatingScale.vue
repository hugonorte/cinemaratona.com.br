<script setup lang="ts">
/**
 * Nota de 1 a `max` (padrão 10) em botões numerados (radiogroup). Os valores até o escolhido
 * (ou até o que está sob o ponteiro/foco) acendem em dourado. 5 por linha no celular.
 */
const props = withDefaults(defineProps<{
  modelValue?: number
  max?: number
  label: string
}>(), { modelValue: 0, max: 10 })

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const { t } = useI18n()
const hovered = ref(0)
const shown = computed(() => hovered.value || props.modelValue)
</script>

<template>
  <div class="rating-scale" role="radiogroup" :aria-label="label" @mouseleave="hovered = 0">
    <button
      v-for="i in max"
      :key="i"
      type="button"
      role="radio"
      class="rating-scale__value"
      :class="{ 'rating-scale__value--on': i <= shown, 'rating-scale__value--chosen': i === modelValue }"
      :aria-checked="i === modelValue"
      :aria-label="t('movie.rateN', { n: i, max })"
      :data-cy="`rate-${i}`"
      @mouseenter="hovered = i"
      @focus="hovered = i"
      @blur="hovered = 0"
      @click="emit('update:modelValue', i)"
    >
      {{ i }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
.rating-scale {
  display: grid;
  grid-template-columns: repeat(5, minmax(40px, 1fr));
  gap: 6px;
  max-width: 260px;

  &__value {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    font-family: $font-heading;
    font-size: 0.9rem;
    font-weight: 700;
    transition:
      background 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease;

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &--on {
      border-color: rgba(255, 204, 0, 0.55);
      background: $gold-soft;
      color: $gold;
    }

    &--chosen {
      background: $gold;
      color: $ink;
      box-shadow: 0 0 14px rgba(255, 204, 0, 0.35);
    }
  }
}
</style>
