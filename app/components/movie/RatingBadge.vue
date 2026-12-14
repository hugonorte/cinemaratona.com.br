<script setup lang="ts">
defineProps<{ value: string }>()
const { t } = useI18n()
</script>

<template>
  <span class="rating-badge" :aria-label="t('movie.tmdbScore', { value })">
    <BaseIcon name="star" filled :size="13" class="rating-badge__icon" />
    <span aria-hidden="true">{{ value }}</span>
  </span>
</template>

<style lang="scss" scoped>
.rating-badge {
  @include glass;

  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: 1px solid rgba(255, 204, 0, 0.25);
  border-radius: $radius-sm;
  color: $white;
  font-size: 0.8rem;
  font-weight: 700;

  &__icon {
    color: $gold;
  }
}
</style>
