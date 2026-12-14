<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** Botão do design system. Com `to`, vira link (NuxtLink) com a mesma aparência. */
const props = withDefaults(defineProps<{
  variant?: 'primary' | 'outline' | 'ghost'
  size?: 'md' | 'lg'
  to?: RouteLocationRaw
  type?: 'button' | 'submit'
  block?: boolean
  loading?: boolean
  disabled?: boolean
}>(), { variant: 'primary', size: 'md', to: undefined, type: 'button', block: false, loading: false, disabled: false })

const classes = computed(() => [
  'base-button',
  `base-button--${props.variant}`,
  `base-button--${props.size}`,
  { 'base-button--block': props.block, 'base-button--loading': props.loading },
])
</script>

<template>
  <NuxtLink v-if="to" :to="to" :class="classes">
    <slot />
  </NuxtLink>
  <button v-else :type="type" :class="classes" :disabled="disabled || loading" :aria-busy="loading || undefined">
    <span v-if="loading" class="base-button__spinner" aria-hidden="true" />
    <slot />
  </button>
</template>

<style lang="scss" scoped>
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 9px 20px;
  border-radius: $radius-sm;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition: all $transition;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }

  &--lg {
    min-height: 48px;
    padding: 13px 32px;
    font-size: 0.975rem;
    border-radius: 7px;
  }

  &--block {
    width: 100%;
  }

  &--primary {
    background: $gradient-button;
    color: $white;
    box-shadow: 0 4px 18px rgba(229, 25, 35, 0.35);

    @include hover {
      background: $gradient-button-hover;
      transform: translateY(-1px);
      box-shadow: 0 6px 24px rgba(229, 25, 35, 0.55);
    }
  }

  &--outline {
    border: 1px solid rgba(229, 25, 35, 0.55);
    background: rgba(229, 25, 35, 0.06);
    color: $white;

    @include hover {
      border-color: $red-bright;
      background: rgba(229, 25, 35, 0.16);
      box-shadow: 0 0 18px rgba(229, 25, 35, 0.25);
    }
  }

  &--ghost {
    border: 1px solid $border-subtle;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;

    @include hover {
      border-color: rgba(255, 255, 255, 0.2);
      color: $white;
    }
  }

  &__spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-top-color: $white;
    border-radius: 50%;
    animation: base-button-spin 0.7s linear infinite;
  }
}

@keyframes base-button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
