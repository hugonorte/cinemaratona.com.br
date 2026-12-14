<script setup lang="ts">
/** Estrelas só de leitura (ex.: depoimentos da home). Para dar nota, use <RatingScale>. */
withDefaults(defineProps<{
  modelValue?: number
  max?: number
  size?: number
}>(), { modelValue: 0, max: 5, size: 24 })

const { t } = useI18n()
</script>

<template>
  <div class="star-rating" role="img" :aria-label="t('movie.starsLabel', { n: modelValue, max })">
    <BaseIcon
      v-for="i in max"
      :key="i"
      name="star"
      filled
      :size="size"
      class="star-rating__star"
      :class="{ 'star-rating__star--on': i <= modelValue }"
    />
  </div>
</template>

<style lang="scss" scoped>
.star-rating {
  display: flex;
  align-items: center;
  gap: 3px;

  &__star {
    color: rgba(255, 255, 255, 0.22);

    &--on {
      color: $gold;
    }
  }
}
</style>
