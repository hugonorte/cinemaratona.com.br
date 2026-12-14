<script setup lang="ts">
import type { IconName } from '~/types/icon'
import { TAB_VIEWS } from '~/types/profile'
import type { ProfileView, TabView } from '~/types/profile'

/**
 * Ícones ao lado do título do feed: trocam a visão principal (feed, favoritos, reviews, ranking).
 * Numa lista aberta pelos números do topo, nenhum ícone fica ativo (o do feed recebe o foco).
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
  <div class="profile-view-tabs" role="tablist" :aria-label="t('profile.views.label')">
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
</template>

<style lang="scss" scoped>
.profile-view-tabs {
  display: flex;
  gap: 6px;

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
