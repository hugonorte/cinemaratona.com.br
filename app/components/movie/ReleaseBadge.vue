<script setup lang="ts">
/** Fita vermelha com dia/mês de estreia (canto superior esquerdo do pôster). */
defineProps<{ day: string, month: string, label: string }>()
</script>

<template>
  <span class="release-badge" :aria-label="label">
    <span class="release-badge__day" aria-hidden="true">{{ day }}</span>
    <span class="release-badge__month" aria-hidden="true">{{ month }}</span>
  </span>
</template>

<style lang="scss" scoped>
.release-badge {
  display: block;
  padding: 6px 8px 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-top: none;
  border-radius: 0 0 $radius-sm $radius-sm;
  background: linear-gradient(180deg, $red-ribbon 0%, $red-ribbon-dark 100%);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.55);
  color: $white;
  line-height: 1;
  text-align: center;

  &__day {
    display: block;
    font-family: $font-heading;
    font-size: 1.05rem;
    font-weight: 800;
  }

  &__month {
    display: block;
    margin-top: 2px;
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    opacity: 0.92;
  }
}
</style>
