<script setup lang="ts">
/** Rótulo + input do design system (v-model). Atributos extras (data-cy, autocomplete...) vão para o input. */
defineOptions({ inheritAttrs: false })

defineProps<{
  id: string
  label: string
  type?: string
  hint?: string
}>()

const model = defineModel<string>({ default: '' })
</script>

<template>
  <div class="form-field">
    <label class="form-field__label" :for="id">{{ label }}</label>
    <div class="form-field__control">
      <input
        :id="id"
        v-model="model"
        class="form-field__input"
        :class="{ 'form-field__input--with-suffix': Boolean($slots.suffix) }"
        :type="type ?? 'text'"
        :aria-describedby="hint ? `${id}-hint` : undefined"
        v-bind="$attrs"
      >
      <div v-if="$slots.suffix" class="form-field__suffix">
        <slot name="suffix" />
      </div>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="form-field__hint">
      {{ hint }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.form-field {
  margin-bottom: 14px;

  &__label {
    display: block;
    margin-bottom: 6px;
    font-size: 0.8rem;
    font-weight: 600;
    color: $text-secondary;
  }

  &__control {
    position: relative;
  }

  &__input {
    width: 100%;
    min-height: 44px;
    padding: 11px 14px;
    border: 1px solid $border-strong;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    color: $white;
    // 16px no celular evita o zoom automático do iOS ao focar
    font-size: 1rem;
    outline: none;
    transition: border-color 0.2s ease;

    &--with-suffix {
      padding-right: 46px;
    }

    @include mq(sm) {
      font-size: 0.92rem;
    }

    &::placeholder {
      color: $text-muted;
    }

    &:focus {
      border-color: $red-primary;
    }
  }

  &__suffix {
    position: absolute;
    top: 50%;
    right: 4px;
    display: flex;
    align-items: center;
    transform: translateY(-50%);
  }

  &__hint {
    margin-top: 6px;
    font-size: 0.76rem;
    color: $text-muted;
  }
}
</style>
