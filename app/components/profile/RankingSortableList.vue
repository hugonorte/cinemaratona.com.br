<script setup lang="ts">
import type { RankedMovie } from '~/types/profile'

/**
 * Ranking editável: lista numerada em que o dono clica e arrasta um filme para mudar a posição
 * (como uma lista de prioridades). Sem biblioteca: pointer events.
 * - Mouse: arrasta pelo card inteiro. Toque: pela alça (o resto do card continua rolando a página).
 * - Teclado / leitor de tela: botões subir e descer; a nova posição é anunciada.
 * - Perto da borda da janela, a página rola sozinha durante o arraste.
 */
const props = defineProps<{ items: RankedMovie[] }>()
const emit = defineEmits<{
  move: [from: number, to: number]
  remove: [item: RankedMovie]
}>()

const { t } = useI18n()
const listEl = ref<HTMLOListElement | null>(null)
const announcement = ref('')

/** Distância mínima (px) para um clique virar arraste. */
const DRAG_THRESHOLD = 6
const EDGE = 80
const MAX_SCROLL_SPEED = 18

interface DragState {
  index: number
  pointerId: number
  startPageY: number
  clientY: number
  active: boolean
  /** Topo (na página) e altura de cada item no início do arraste. */
  rects: { top: number, height: number }[]
  gap: number
  dy: number
  target: number
}

const drag = ref<DragState | null>(null)
let frame = 0

function pageY(clientY: number) {
  return clientY + window.scrollY
}

function onPointerDown(event: PointerEvent, index: number) {
  if (event.button !== 0 || props.items.length < 2) return
  const target = event.target as HTMLElement
  if (target.closest('button')) return
  if (event.pointerType !== 'mouse' && !target.closest('[data-drag-handle]')) return
  drag.value = {
    index,
    pointerId: event.pointerId,
    startPageY: pageY(event.clientY),
    clientY: event.clientY,
    active: false,
    rects: [],
    gap: 12,
    dy: 0,
    target: index,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
}

function start(state: DragState) {
  // Filhos diretos da lista, na ordem do DOM (= ordem dos itens).
  const els = Array.from(listEl.value?.children ?? []) as HTMLElement[]
  state.rects = els.map((el) => {
    const r = el.getBoundingClientRect()
    return { top: pageY(r.top), height: r.height }
  })
  const [a, b] = state.rects
  state.gap = a && b ? Math.max(0, b.top - (a.top + a.height)) : 12
  state.active = true
  frame = requestAnimationFrame(autoScroll)
}

function update(state: DragState) {
  state.dy = pageY(state.clientY) - state.startPageY
  const own = state.rects[state.index]!
  const center = own.top + own.height / 2 + state.dy
  let target = state.index
  for (let j = state.index + 1; j < state.rects.length; j++) {
    const r = state.rects[j]!
    if (center > r.top + r.height / 2) target = j
  }
  for (let j = state.index - 1; j >= 0; j--) {
    const r = state.rects[j]!
    if (center < r.top + r.height / 2) target = j
  }
  state.target = target
}

function onPointerMove(event: PointerEvent) {
  const state = drag.value
  if (!state || event.pointerId !== state.pointerId) return
  state.clientY = event.clientY
  if (!state.active) {
    if (Math.abs(pageY(event.clientY) - state.startPageY) < DRAG_THRESHOLD) return
    start(state)
  }
  event.preventDefault()
  update(state)
}

/** Rola a página quando o ponteiro está perto da borda de cima ou de baixo. */
function autoScroll() {
  const state = drag.value
  if (!state?.active) return
  const y = state.clientY
  let speed = 0
  if (y < EDGE) speed = -Math.ceil(((EDGE - y) / EDGE) * MAX_SCROLL_SPEED)
  else if (y > window.innerHeight - EDGE) speed = Math.ceil(((y - (window.innerHeight - EDGE)) / EDGE) * MAX_SCROLL_SPEED)
  if (speed) {
    window.scrollBy(0, speed)
    update(state)
  }
  frame = requestAnimationFrame(autoScroll)
}

/** Depois de arrastar sobre um link (pôster, título), o clique que vem em seguida é ignorado. */
function swallowNextClick() {
  const handler = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }
  window.addEventListener('click', handler, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', handler, { capture: true }), 0)
}

function finish(commit: boolean) {
  const state = drag.value
  cancelAnimationFrame(frame)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
  drag.value = null
  if (!state?.active) return
  swallowNextClick()
  if (commit && state.target !== state.index) {
    const item = props.items[state.index]!
    emit('move', state.index, state.target)
    announcement.value = t('profile.ranking.moved', { title: item.movie.title, n: state.target + 1 })
  }
}

const onPointerUp = () => finish(true)
const onPointerCancel = () => finish(false)

onBeforeUnmount(() => finish(false))

/** Deslocamento de cada item durante o arraste (valor dinâmico: estilo inline). */
function offset(index: number): string | undefined {
  const state = drag.value
  if (!state?.active) return undefined
  if (index === state.index) return `translateY(${state.dy}px)`
  const shift = state.rects[state.index]!.height + state.gap
  if (index > state.index && index <= state.target) return `translateY(${-shift}px)`
  if (index < state.index && index >= state.target) return `translateY(${shift}px)`
  return 'translateY(0)'
}

function moveBy(index: number, step: number) {
  const to = index + step
  if (to < 0 || to >= props.items.length) return
  const item = props.items[index]!
  emit('move', index, to)
  announcement.value = t('profile.ranking.moved', { title: item.movie.title, n: to + 1 })
}
</script>

<template>
  <div class="ranking-sortable" :class="{ 'ranking-sortable--dragging': drag?.active }">
    <p class="ranking-sortable__hint">
      <BaseIcon name="grip" :size="16" />
      {{ t('profile.ranking.dragHint') }}
    </p>

    <ol ref="listEl" class="ranking-sortable__list" data-cy="ranking-list">
      <ProfileMovieCard
        v-for="(item, index) in items"
        :key="item.movie.id"
        :movie="item.movie"
        :position="index + 1"
        :rating="item.rating"
        class="ranking-sortable__item"
        :class="{ 'ranking-sortable__item--dragged': drag?.active && drag.index === index }"
        :style="{ transform: offset(index) }"
        :data-cy="`ranking-item-${item.movie.id}`"
        @pointerdown="onPointerDown($event, index)"
        @dragstart.prevent
      >
        <template #handle>
          <span class="ranking-sortable__handle" data-drag-handle :title="t('profile.ranking.dragHint')" aria-hidden="true">
            <BaseIcon name="grip" :size="18" />
          </span>
        </template>
        <template #actions>
          <div class="ranking-sortable__actions">
            <button
              type="button"
              class="ranking-sortable__action"
              :disabled="index === 0"
              :aria-label="t('profile.ranking.moveUp', { title: item.movie.title })"
              :data-cy="`ranking-up-${item.movie.id}`"
              @click="moveBy(index, -1)"
            >
              <BaseIcon name="arrow-up" :size="16" />
            </button>
            <button
              type="button"
              class="ranking-sortable__action"
              :disabled="index === items.length - 1"
              :aria-label="t('profile.ranking.moveDown', { title: item.movie.title })"
              :data-cy="`ranking-down-${item.movie.id}`"
              @click="moveBy(index, 1)"
            >
              <BaseIcon name="arrow-down" :size="16" />
            </button>
            <button
              type="button"
              class="ranking-sortable__action ranking-sortable__action--remove"
              :aria-label="t('profile.ranking.remove', { title: item.movie.title })"
              :data-cy="`ranking-remove-${item.movie.id}`"
              @click="emit('remove', item)"
            >
              <BaseIcon name="close" :size="15" />
            </button>
          </div>
        </template>
      </ProfileMovieCard>
    </ol>

    <p class="ranking-sortable__live" aria-live="polite">
      {{ announcement }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.ranking-sortable {
  &__hint {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
    color: $text-muted;
    font-size: 0.8rem;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  // Com o mouse, o card inteiro pode ser arrastado.
  &__item {
    position: relative;
    cursor: grab;
    user-select: none;
    transition:
      transform 0.2s $ease-out,
      box-shadow $transition,
      border-color $transition;

    @include reduced-motion {
      transition: none;
    }

    :deep(img),
    :deep(a) {
      -webkit-user-drag: none;
    }

    &--dragged {
      z-index: 2;
      border-color: $border-hover;
      box-shadow: $shadow-card-hover;
      cursor: grabbing;
      transition: box-shadow $transition;
    }
  }

  &--dragging &__item {
    cursor: grabbing;
  }

  // No toque, só a alça arrasta (o resto do card deixa a página rolar).
  &__handle {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    align-self: stretch;
    width: 28px;
    margin: -12px 0 -12px -6px;
    color: $text-muted;
    touch-action: none;

    @include mq(sm) {
      margin: -14px 0 -14px -10px;
    }
  }

  &__actions {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 4px;

    @include mq(sm) {
      flex-direction: row;
      align-self: center;
    }
  }

  &__action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: 1px solid $border-subtle;
    border-radius: $radius-sm;
    color: $text-secondary;
    cursor: pointer;
    transition:
      border-color $transition,
      color $transition;

    @include hover {
      border-color: $border-hover;
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 2px;
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }

    &--remove {
      @include hover {
        color: $red-bright;
      }
    }
  }

  &__live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}
</style>
