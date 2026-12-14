<script setup lang="ts">
/** Título de seção: centralizado com linha neon, ou à esquerda com barra vermelho→dourado. */
withDefaults(defineProps<{
  align?: 'center' | 'left'
  divider?: boolean
  id?: string
}>(), { align: 'center', divider: false, id: undefined })
</script>

<template>
  <div class="section-heading" :class="`section-heading--${align}`">
    <h2 :id="id" class="section-heading__title">
      <slot />
    </h2>
    <div v-if="divider" class="section-heading__divider" aria-hidden="true" />
  </div>
</template>

<style lang="scss" scoped>
.section-heading {
  &__title {
    @include heading-caps(1.05rem, 1.48rem);
  }

  &--center {
    text-align: center;
  }

  &--left &__title {
    display: flex;
    align-items: center;
    gap: 12px;
    letter-spacing: 0.06em;

    &::before {
      content: '';
      flex-shrink: 0;
      width: 4px;
      height: 22px;
      border-radius: 3px;
      background: $gradient-accent-vertical;
    }
  }

  &__divider {
    height: 2px;
    max-width: 960px;
    margin: 18px auto 32px;
    border-radius: 2px;
    background: linear-gradient(
      90deg,
      transparent 0%,
      rgba(229, 25, 35, 0.35) 20%,
      rgba(255, 59, 69, 0.9) 50%,
      rgba(229, 25, 35, 0.35) 80%,
      transparent 100%
    );
    box-shadow: 0 0 16px rgba(229, 25, 35, 0.55);

    @include mq(md) {
      margin-bottom: 44px;
    }
  }
}
</style>
