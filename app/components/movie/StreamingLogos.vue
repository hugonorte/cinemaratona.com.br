<script setup lang="ts">
import type { StreamingProvider } from '~/types/movie'

/**
 * Fichas claras com o logo de cada streaming (vários logos oficiais são escuros). Logo local
 * (public/images/streamings) quando existe; senão o logo do TMDB e o nome. Só exibição.
 * `size`: md na página do filme, sm em listas (ao lado do card).
 */
const props = withDefaults(defineProps<{
  providers: StreamingProvider[]
  size?: 'sm' | 'md'
}>(), { size: 'md' })

const tmdbImage = useTmdbImage()
// Logos do TMDB que falharam ao carregar somem (fica só o nome).
const failed = ref(new Set<string>())
const markFailed = (id: string) => (failed.value = new Set(failed.value).add(id))

const items = computed(() => props.providers.map(p => ({
  ...p,
  local: streamingLogo(p.id),
  remote: tmdbImage(p.logo_path, 'w185'),
})))
</script>

<template>
  <ul class="streaming-logos" :class="`streaming-logos--${size}`">
    <li v-for="provider in items" :key="provider.id">
      <span class="streaming-logos__provider" :title="provider.name" :data-cy="`streaming-${provider.id}`">
        <img
          v-if="provider.local"
          :src="provider.local"
          :alt="provider.name"
          class="streaming-logos__logo"
          width="88"
          height="32"
          loading="lazy"
        >
        <template v-else>
          <img
            v-if="provider.remote && !failed.has(provider.id)"
            :src="provider.remote"
            alt=""
            class="streaming-logos__icon"
            width="28"
            height="28"
            loading="lazy"
            @error="markFailed(provider.id)"
          >
          <span class="streaming-logos__name">{{ provider.name }}</span>
        </template>
      </span>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.streaming-logos {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;

  &__provider {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 112px;
    height: 52px;
    padding: 8px 14px;
    border: 1px solid rgba(255, 255, 255, 0.85);
    border-radius: $radius-md;
    background: $text-primary;
    color: $ink;
  }

  &__logo {
    width: auto;
    max-width: 88px;
    height: auto;
    max-height: 32px;
    object-fit: contain;
  }

  &__icon {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    border-radius: $radius-sm;
  }

  &__name {
    font-size: 0.85rem;
    font-weight: 700;
    white-space: nowrap;
  }

  // Compacto (listas): fichas menores ao lado do card do filme.
  &--sm {
    gap: 6px;
  }

  &--sm &__provider {
    min-width: 72px;
    height: 34px;
    padding: 5px 9px;
    border-radius: $radius-sm;
  }

  &--sm &__logo {
    max-width: 58px;
    max-height: 20px;
  }

  &--sm &__icon {
    width: 20px;
    height: 20px;
  }

  &--sm &__name {
    font-size: 0.75rem;
  }
}
</style>
