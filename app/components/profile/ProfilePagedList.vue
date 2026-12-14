<script setup lang="ts">
/**
 * Cards empilhados na vertical com estados de carregamento, vazio e erro, e o botão "Ver mais".
 * O conteúdo (os <li>) vem do slot padrão.
 */
withDefaults(defineProps<{
  count: number
  loading?: boolean
  failed?: boolean
  hasMore?: boolean
  loadingMore?: boolean
  emptyText: string
}>(), { loading: false, failed: false, hasMore: false, loadingMore: false })

defineEmits<{ more: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="profile-paged-list">
    <ol v-if="loading" class="profile-paged-list__items" aria-hidden="true">
      <li v-for="i in 3" :key="i" class="profile-paged-list__skeleton" />
    </ol>
    <p v-else-if="failed" class="profile-paged-list__message" role="alert">
      {{ t('errors.INTERNAL_SERVER_ERROR') }}
    </p>
    <p v-else-if="count === 0" class="profile-paged-list__message" data-cy="profile-empty">
      {{ emptyText }}
    </p>
    <template v-else>
      <ol class="profile-paged-list__items">
        <slot />
      </ol>
      <div v-if="hasMore" class="profile-paged-list__more">
        <BaseButton variant="outline" :loading="loadingMore" data-cy="load-more" @click="$emit('more')">
          {{ t('profile.loadMore') }}
        </BaseButton>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.profile-paged-list {
  &__items {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__skeleton {
    height: 104px;
    border: 1px solid $border-subtle;
    border-radius: $radius-md;
    background: linear-gradient(90deg, $bg-card 0%, $bg-card-hover 50%, $bg-card 100%) 0 0 / 200% 100%;
    animation: profile-paged-list-shimmer 1.4s ease-in-out infinite;

    @include reduced-motion {
      animation: none;
    }
  }

  &__message {
    padding: 28px 20px;
    border: 1px dashed $border-strong;
    border-radius: $radius-md;
    color: $text-secondary;
    font-size: 0.9rem;
    text-align: center;
  }

  &__more {
    display: flex;
    justify-content: center;
    margin-top: 20px;

    > * {
      width: 100%;

      @include mq(sm) {
        width: auto;
        min-width: 200px;
      }
    }
  }
}

@keyframes profile-paged-list-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: -100% 0;
  }
}
</style>
