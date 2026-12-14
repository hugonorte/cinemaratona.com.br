<script setup lang="ts">
/** Pôster do TMDB com fallback desenhado (sem imagem ou falha ao carregar). */
const props = withDefaults(defineProps<{
  path: string | null
  title: string
  size?: 'w185' | 'w342' | 'w500'
  eager?: boolean
}>(), { size: 'w342', eager: false })

const { t } = useI18n()
const tmdbImage = useTmdbImage()
const failed = ref(false)
const src = computed(() => (failed.value ? null : tmdbImage(props.path, props.size)))
watch(() => props.path, () => (failed.value = false))
</script>

<template>
  <img
    v-if="src"
    class="movie-poster"
    :src="src"
    :alt="t('movie.posterAlt', { title })"
    :loading="eager ? 'eager' : 'lazy'"
    decoding="async"
    width="342"
    height="513"
    @error="failed = true"
  >
  <div v-else class="movie-poster movie-poster--fallback" role="img" :aria-label="t('movie.posterAlt', { title })">
    <svg viewBox="0 0 300 450" aria-hidden="true">
      <circle cx="150" cy="180" r="44" fill="none" stroke="currentColor" stroke-width="3" opacity="0.6" />
      <polygon points="140,162 172,180 140,198" class="movie-poster__play" />
    </svg>
    <span class="movie-poster__title">{{ title }}</span>
  </div>
</template>

<style lang="scss" scoped>
.movie-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;

  &--fallback {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 16px;
    background: linear-gradient(135deg, #2a0d12 0%, #0d0b10 100%);
    color: $red-primary;
    text-align: center;

    svg {
      width: 60%;
      height: auto;
    }
  }

  &__play {
    fill: $gold;
    opacity: 0.85;
  }

  &__title {
    @include line-clamp(2);

    color: $white;
    font-size: 0.85rem;
    font-weight: 700;
  }
}
</style>
