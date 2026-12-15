<script setup lang="ts">
import type { IconName } from '~/types/icon'
import { TAB_VIEWS } from '~/types/profile'
import type { ProfileView, TabView } from '~/types/profile'

/**
 * Ícones ao lado do título do feed: trocam a visão principal (feed, favoritos, reviews, ranking).
 * Numa lista aberta pelos números do topo, nenhum ícone fica ativo (o do feed recebe o foco).
 * Abaixo deles, uma legenda fixa diz o que cada ícone significa (só visual: as abas já têm
 * aria-label, então a legenda fica fora da árvore de acessibilidade).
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
  <div class="profile-view-tabs">
    <div class="profile-view-tabs__list" role="tablist" :aria-label="t('profile.views.label')">
      <button
        v-for="(view, index) in TAB_VIEWS"
        :id="`profile-tab-${view}`"
        :key="view"
        ref="tabs"
        type="button"
        role="tab"
        class="profile-view-tabs__tab"
        :class="{ 'profile-view-tabs__tab--active': view === modelValue }"
        :aria-selected="view === modelValue"
        :aria-controls="controls"
        :aria-label="t(`profile.views.${view}`)"
        :title="t(`profile.views.${view}`)"
        :tabindex="view === focusable ? 0 : -1"
        :data-cy="`profile-tab-${view}`"
        @click="emit('update:modelValue', view)"
        @keydown="onKeydown($event, index)"
      >
        <BaseIcon :name="ICONS[view]" :size="18" :filled="view === 'favoritos' && view === modelValue" />
      </button>
    </div>

    <ul class="profile-view-tabs__legend" aria-hidden="true" data-cy="profile-tabs-legend">
      <li
        v-for="view in TAB_VIEWS"
        :key="view"
        class="profile-view-tabs__legend-item"
        :class="{ 'profile-view-tabs__legend-item--active': view === modelValue }"
      >
        <BaseIcon :name="ICONS[view]" :size="13" />
        {{ t(`profile.views.${view}`) }}
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.profile-view-tabs {
  display: flex;
  flex-direction: column;
  gap: 8px;

  // Com o título ao lado (a partir de sm), ícones e legenda alinham à direita.
  @include mq(sm) {
    align-items: flex-end;
  }

  &__list {
    display: flex;
    gap: 6px;
  }

  &__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    color: $text-muted;
    font-size: 0.75rem;
  }

  &__legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;

    &--active {
      color: $red-bright;
    }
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
