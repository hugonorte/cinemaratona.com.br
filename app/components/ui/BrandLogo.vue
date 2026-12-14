<script setup lang="ts">
withDefaults(defineProps<{ height?: number, link?: boolean }>(), { height: 26, link: true })
const localePath = useLocalePath()
</script>

<template>
  <NuxtLink v-if="link" :to="localePath('/')" class="brand-logo" :aria-label="$t('a11y.home')">
    <img src="/logo_cinemaratona.svg" alt="Cinemaratona" :style="{ height: `${height}px` }" width="154" height="20">
  </NuxtLink>
  <img v-else class="brand-logo" src="/logo_cinemaratona.svg" alt="Cinemaratona" :style="{ height: `${height}px` }" width="154" height="20">
</template>

<style lang="scss" scoped>
.brand-logo {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  transition:
    transform $transition,
    filter $transition;

  @include hover {
    transform: scale(1.03);
    filter: drop-shadow(0 0 10px rgba(255, 204, 0, 0.25));
  }
}

.brand-logo img,
img.brand-logo {
  width: auto;
}
</style>
