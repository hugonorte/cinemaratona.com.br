<script setup lang="ts">
const { toast } = useToast()
</script>

<template>
  <div class="app-toast" :class="{ 'app-toast--visible': toast.visible }" role="status" aria-live="polite">
    <span class="app-toast__dot" aria-hidden="true" />
    <span>{{ toast.message }}</span>
  </div>
</template>

<style lang="scss" scoped>
.app-toast {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: $z-toast;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  background: #17131d;
  border: 1px solid rgba(229, 25, 35, 0.5);
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
  color: $white;
  font-size: 0.88rem;
  font-weight: 500;
  opacity: 0;
  pointer-events: none;
  transform: translateY(20px);
  transition: all 0.28s $ease-out;

  @include mq(sm) {
    left: auto;
    right: 24px;
    bottom: 24px;
    max-width: 420px;
  }

  &--visible {
    opacity: 1;
    transform: translateY(0);
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: $gold;
    box-shadow: 0 0 10px $gold;
  }
}
</style>
