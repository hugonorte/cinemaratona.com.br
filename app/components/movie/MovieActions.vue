<script setup lang="ts">
/** Ações do filme abaixo do pôster: assistido, favorito e lista "quero assistir" (alternam). */
defineProps<{ watched: boolean, favorite: boolean, listed: boolean }>()
defineEmits<{ watched: [], favorite: [], listed: [], recommend: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="movie-actions">
    <BaseButton
      block
      variant="outline"
      class="movie-actions__button"
      :class="{ 'movie-actions__button--on': watched }"
      :aria-pressed="watched"
      data-cy="movie-watched"
      @click="$emit('watched')"
    >
      <BaseIcon :name="watched ? 'check' : 'eye'" :size="17" />
      {{ watched ? t('moviePage.actions.watched') : t('moviePage.actions.markWatched') }}
    </BaseButton>

    <BaseButton
      block
      variant="outline"
      class="movie-actions__button"
      :class="{ 'movie-actions__button--on': favorite }"
      :aria-pressed="favorite"
      data-cy="movie-favorite"
      @click="$emit('favorite')"
    >
      <BaseIcon name="heart" :filled="favorite" :size="17" />
      {{ favorite ? t('moviePage.actions.favorited') : t('moviePage.actions.markFavorite') }}
    </BaseButton>

    <BaseButton
      block
      variant="outline"
      class="movie-actions__button"
      :class="{ 'movie-actions__button--on': listed }"
      :aria-pressed="listed"
      data-cy="movie-listed"
      @click="$emit('listed')"
    >
      <BaseIcon name="bookmark" :filled="listed" :size="17" />
      {{ listed ? t('moviePage.actions.listed') : (watched ? t('moviePage.actions.rewatch') : t('moviePage.actions.addToList')) }}
    </BaseButton>

    <BaseButton
      v-if="watched"
      block
      variant="outline"
      class="movie-actions__button"
      data-cy="movie-recommend"
      @click="$emit('recommend')"
    >
      <BaseIcon name="share" :size="17" />
      {{ t('moviePage.actions.recommend') }}
    </BaseButton>
  </div>
</template>

<style lang="scss" scoped>
.movie-actions {
  display: grid;
  gap: 10px;

  &__button {
    min-height: 46px;
  }

  &__button--on {
    border-color: rgba(229, 25, 35, 0.55);
    background: rgba(229, 25, 35, 0.12);
    color: $white;

    :deep(.base-icon) {
      color: $red-bright;
    }
  }
}
</style>
