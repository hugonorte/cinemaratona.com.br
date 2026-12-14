<script setup lang="ts">
import { SUPPORTED_LOCALES } from '../../../layers/api/server/lib/locale'
import type { Locale } from '../../../layers/api/server/lib/locale'

/** Seletor de idioma (PT/EN/ES). `inline` mostra as opções lado a lado (menu mobile). */
withDefaults(defineProps<{ inline?: boolean }>(), { inline: false })

const { t, locale } = useI18n()
const { switchTo } = useLocaleSwitch()
const root = ref<HTMLElement | null>(null)
const { open, toggle, close } = useDropdown(root)

const short = (code: string) => code.split('-')[0]!.toUpperCase()

async function choose(code: Locale) {
  close()
  if (code !== locale.value) await switchTo(code)
}
</script>

<template>
  <div v-if="inline" class="language-switcher language-switcher--inline" role="group" :aria-label="t('nav.language')">
    <button
      v-for="code in SUPPORTED_LOCALES"
      :key="code"
      type="button"
      class="language-switcher__chip"
      :class="{ 'language-switcher__chip--active': code === locale }"
      :aria-pressed="code === locale"
      :lang="code"
      @click="choose(code)"
    >
      {{ t(`languages.${code}`) }}
    </button>
  </div>

  <div v-else ref="root" class="language-switcher" :class="{ 'language-switcher--open': open }">
    <button
      type="button"
      class="language-switcher__button"
      aria-haspopup="true"
      :aria-expanded="open"
      :aria-label="t('nav.language')"
      data-cy="locale-switcher"
      @click="toggle"
    >
      <span>{{ short(locale) }}</span>
      <BaseIcon name="chevron-down" :size="12" />
    </button>
    <ul class="language-switcher__menu">
      <li v-for="code in SUPPORTED_LOCALES" :key="code">
        <button
          type="button"
          class="language-switcher__option"
          :class="{ 'language-switcher__option--active': code === locale }"
          :aria-current="code === locale ? 'true' : undefined"
          :lang="code"
          :tabindex="open ? 0 : -1"
          :data-cy="`locale-option-${code}`"
          @click="choose(code)"
        >
          {{ t(`languages.${code}`) }} <span>{{ short(code) }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.language-switcher {
  position: relative;

  &__button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid $border-subtle;
    border-radius: $radius-sm;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    font-size: 0.82rem;
    font-weight: 600;
    transition: all $transition;

    @include hover {
      border-color: rgba(255, 255, 255, 0.2);
      color: $white;
    }
  }

  &__menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: $z-menu;
    min-width: 130px;
    padding: 6px;
    border: 1px solid $border-subtle;
    border-radius: 8px;
    background: $bg-menu;
    box-shadow: $shadow-menu;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-6px);
    transition: all 0.2s ease;
  }

  &--open &__menu {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  &__option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 8px 10px;
    border-radius: 5px;
    color: $text-secondary;
    font-size: 0.82rem;
    transition:
      background 0.15s ease,
      color 0.15s ease;

    &:hover,
    &--active {
      background: rgba(229, 25, 35, 0.15);
      color: $white;
    }
  }

  &--inline {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__chip {
    min-height: 40px;
    padding: 8px 14px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    color: $text-secondary;
    font-size: 0.85rem;
    font-weight: 500;

    &--active {
      border-color: rgba(229, 25, 35, 0.55);
      background: rgba(229, 25, 35, 0.15);
      color: $white;
    }
  }
}
</style>
