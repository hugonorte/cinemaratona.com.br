<script setup lang="ts">
/**
 * Modal acessível: renderizado no <body>, fecha com Esc, clique no fundo ou botão,
 * e devolve o foco para quem o abriu. No celular vira uma "folha" presa à base da tela.
 */
const props = withDefaults(defineProps<{
  open: boolean
  labelledby?: string
  size?: 'sm' | 'md'
  /** Quando true, só fecha pelo botão "x" (ignora Esc e clique no fundo). */
  closeButtonOnly?: boolean
}>(), { labelledby: undefined, size: 'sm', closeButtonOnly: false })

const emit = defineEmits<{ close: [] }>()

const card = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !props.closeButtonOnly) emit('close')
}

watch(() => props.open, async (open) => {
  if (!import.meta.client) return
  if (open) {
    previousFocus = document.activeElement as HTMLElement | null
    document.addEventListener('keydown', onKeydown)
    await nextTick()
    card.value?.querySelector<HTMLElement>('input, button:not(.base-modal__close), [href]')?.focus()
  }
  else {
    document.removeEventListener('keydown', onKeydown)
    previousFocus?.focus()
  }
}, { immediate: true })

onBeforeUnmount(() => {
  if (import.meta.client) document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="base-modal">
      <div v-if="open" class="base-modal" @click.self="!closeButtonOnly && emit('close')">
        <div
          ref="card"
          class="base-modal__card"
          :class="`base-modal__card--${size}`"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="labelledby"
        >
          <button type="button" class="base-modal__close" :aria-label="$t('a11y.close')" @click="emit('close')">
            <BaseIcon name="close" :size="16" />
          </button>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
.base-modal {
  position: fixed;
  inset: 0;
  z-index: $z-modal;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(3, 2, 5, 0.82);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);

  @include mq(sm) {
    align-items: center;
    padding: 20px;
  }

  &__card {
    position: relative;
    width: 100%;
    max-height: 92dvh;
    overflow-y: auto;
    padding: 28px 20px calc(24px + env(safe-area-inset-bottom));
    background: $bg-elevated;
    border: 1px solid $border-strong;
    border-radius: $radius-lg $radius-lg 0 0;
    box-shadow:
      0 24px 64px rgba(0, 0, 0, 0.8),
      0 0 32px rgba(229, 25, 35, 0.15);

    @include mq(sm) {
      padding: 28px;
      border-radius: $radius-lg;

      &--sm {
        max-width: 440px;
      }

      &--md {
        max-width: 600px;
      }
    }
  }

  &__close {
    position: absolute;
    top: 14px;
    right: 14px;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.06);
    color: $text-secondary;
    transition: all 0.2s ease;

    @include hover {
      background: rgba(229, 25, 35, 0.22);
      color: $white;
    }
  }
}

// Transição: fundo esmaece, cartão sobe
.base-modal-enter-active,
.base-modal-leave-active {
  transition: opacity 0.25s ease;

  .base-modal__card {
    transition: transform 0.28s $ease-out;
  }
}

.base-modal-enter-from,
.base-modal-leave-to {
  opacity: 0;

  .base-modal__card {
    transform: translateY(24px);

    @include mq(sm) {
      transform: scale(0.95) translateY(10px);
    }
  }
}
</style>
