<script setup lang="ts">
defineProps<{ count: number, label: string }>()
const active = defineModel<number>({ required: true })
const { t } = useI18n()
</script>

<template>
  <div class="carousel-dots" role="group" :aria-label="label">
    <button
      v-for="(_, index) in count"
      :key="index"
      type="button"
      class="carousel-dots__dot"
      :class="{ 'carousel-dots__dot--active': index === active }"
      :aria-label="t('a11y.goToSlide', { n: index + 1 })"
      :aria-current="index === active ? 'true' : undefined"
      @click="active = index"
    />
  </div>
</template>

<style lang="scss" scoped>
.carousel-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  margin-top: 20px;

  &__dot {
    position: relative;
    width: 32px;
    height: 32px;

    // Ponto visível pequeno, área de toque grande
    &::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.24);
      transform: translate(-50%, -50%);
      transition: all $transition;
    }

    @include hover {
      &::after {
        background: rgba(255, 255, 255, 0.55);
      }
    }

    &--active::after {
      background: $red-primary;
      box-shadow: 0 0 10px rgba(229, 25, 35, 0.8);
      transform: translate(-50%, -50%) scale(1.22);
    }
  }
}
</style>
