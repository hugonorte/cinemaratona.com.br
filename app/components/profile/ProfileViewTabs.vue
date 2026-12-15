<script setup lang="ts">
import type { IconName } from '~/types/icon'
import { TAB_VIEWS } from '~/types/profile'
import type { ProfileView, TabView } from '~/types/profile'

/**
 * Ícones ao lado do título do feed: trocam a visão principal (feed, favoritos, reviews, ranking).
 * Numa lista aberta pelos números do topo, nenhum ícone fica ativo (o do feed recebe o foco).
 * Abaixo de cada ícone, fixo, o nome dele (só visual: as abas já têm aria-label, então o
 * nome fica fora da árvore de acessibilidade).
 */
const props = defineProps<{ modelValue: ProfileView, controls: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: ProfileView] }>()
const { t } = useI18n()

const focusable = computed<TabView>(() => ((TAB_VIEWS as readonly string[]).includes(props.modelValue) ? props.modelValue as TabView : 'feed'))

const ICONS: Record<TabView, IconName> = {
  feed: 'activity',
  favoritos: 'heart',
  reviews: 'message',
  ranking: 'trophy',
}

const tabs = ref<HTMLButtonElement[]>([])

/** Setas do teclado entre as abas (padrão WAI-ARIA de tablist). */
function onKeydown(event: KeyboardEvent, index: number) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!step) return
  event.preventDefault()
  const next = (index + step + TAB_VIEWS.length) % TAB_VIEWS.length
  emit('update:modelValue', TAB_VIEWS[next]!)
  tabs.value[next]?.focus()
}
</script>

<template>
  <!-- Cada coluna: o ícone (aba) e, exatamente abaixo, o nome dele. -->
  <div class="profile-view-tabs" role="tablist" :aria-label="t('profile.views.label')">
    <div
      v-for="(view, index) in TAB_VIEWS"
      :key="view"
      class="profile-view-tabs__item"
      :class="{ 'profile-view-tabs__item--active': view === modelValue }"
      role="presentation"
    >
      <button
        :id="`profile-tab-${view}`"
        ref="tabs"
        type="button"
        role="tab"
        class="profile-view-tabs__tab"
        :class="{ 'profile-view-tabs__tab--active': view === modelValue }"
        :aria-selected="view === modelValue"
        :aria-controls="controls"
        :aria-label="t(`profile.views.${view}`)"
        :tabindex="view === focusable ? 0 : -1"
        :data-cy="`profile-tab-${view}`"
        @click="emit('update:modelValue', view)"
        @keydown="onKeydown($event, index)"
      >
        <BaseIcon :name="ICONS[view]" :size="18" :filled="view === 'favoritos' && view === modelValue" />
      </button>
      <!-- Só visual: a aba já tem o nome no aria-label. -->
      <span class="profile-view-tabs__caption" aria-hidden="true" data-cy="profile-tab-caption" @click="emit('update:modelValue', view)">
        {{ t(`profile.views.${view}`) }}
      </span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.profile-view-tabs {
  display: flex;
  align-items: flex-start;
  gap: 10px;

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 44px;
  }

  &__caption {
    color: $text-muted;
    font-size: 0.72rem;
    line-height: 1.2;
    text-align: center;
    white-space: nowrap;
    cursor: pointer;
    transition: color $transition;
  }

  &__item--active &__caption {
    color: $red-bright;
  }

  &__tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    transition:
      border-color $transition,
      background $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 2px;
    }

    &--active {
      border-color: rgba(229, 25, 35, 0.55);
      background: rgba(229, 25, 35, 0.16);
      color: $red-bright;
      box-shadow: 0 0 16px rgba(229, 25, 35, 0.25);
    }
  }
}
</style>
