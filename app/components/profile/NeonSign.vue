<script setup lang="ts">
withDefaults(defineProps<{ text?: string }>(), { text: 'CINEMA' })
</script>

<template>
  <!-- Letreiro neon piscando (decorativo) -->
  <div class="neon-sign" aria-hidden="true">
    {{ text }}
  </div>
</template>

<style lang="scss" scoped>
.neon-sign {
  color: #ffe3e4;
  font-family: $font-display;
  font-size: clamp(2.8rem, 6.5vw, 5.6rem);
  letter-spacing: 0.08em;
  line-height: 1;
  -webkit-text-stroke: 1px $red-neon;
  text-shadow:
    0 0 4px $red-neon,
    0 0 12px rgba(255, 43, 54, 0.95),
    0 0 28px rgba(229, 25, 35, 0.8),
    0 0 56px rgba(229, 25, 35, 0.55);
  transform: rotate(-4deg);
  user-select: none;
  animation: neon-sign-flicker 6s infinite;

  @include reduced-motion {
    animation: none;
  }
}

@keyframes neon-sign-flicker {
  0%,
  18%,
  22%,
  25%,
  53%,
  57%,
  100% {
    opacity: 1;
  }

  20%,
  24%,
  55% {
    opacity: 0.55;
  }
}
</style>
