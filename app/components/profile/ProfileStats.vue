<script setup lang="ts">
import type { ProfileStat } from '~/types/profile'

/** Números do perfil (valor neon + rótulo), separados por linhas verticais. */

defineProps<{ stats: ProfileStat[], loading?: boolean }>()
const { locale } = useI18n()
const NuxtLink = resolveComponent('NuxtLink')
const format = (n: number) => new Intl.NumberFormat(locale.value).format(n)
</script>

<template>
  <ul class="profile-stats">
    <li v-for="stat in stats" :key="stat.key" class="profile-stats__item">
      <component
        :is="stat.to ? NuxtLink : 'div'"
        :to="stat.to"
        class="profile-stats__link"
        :class="{ 'profile-stats__link--active': stat.active }"
        :aria-current="stat.active ? 'true' : undefined"
        :data-cy="`stat-link-${stat.key}`"
      >
        <span class="profile-stats__value" :data-cy="`stat-${stat.key}`">{{ loading ? '–' : format(stat.value) }}</span>
        <span class="profile-stats__label">{{ stat.label }}</span>
      </component>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.profile-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  row-gap: 14px;

  @include mq(sm) {
    justify-content: flex-start;
  }

  &__item {
    padding: 0 14px;

    @include mq(sm) {
      padding: 0 22px;
    }

    &:first-child {
      padding-left: 0;
    }

    & + & {
      border-left: 1px solid rgba(255, 255, 255, 0.14);
    }
  }

  // Número clicável: abre a lista na área principal do perfil.
  &__link {
    position: relative;
    display: block;
    min-height: 44px;
    padding-bottom: 6px;
    transition: opacity $transition;

    &::after {
      content: '';
      position: absolute;
      left: 0;
      bottom: 0;
      width: 0;
      height: 2px;
      border-radius: 2px;
      background: $gradient-accent;
      transition: width $transition;
    }

    &:is(a) {
      @include hover {
        opacity: 0.85;

        &::after {
          width: 100%;
        }
      }
    }

    &:focus-visible {
      outline: 2px solid $gold;
      outline-offset: 4px;
      border-radius: 2px;
    }

    &--active::after {
      width: 100%;
    }
  }

  &__value {
    display: block;
    color: $red-bright;
    font-family: $font-heading;
    font-size: 1.2rem;
    font-weight: 700;
    line-height: 1.2;
    text-shadow: 0 0 14px rgba(229, 25, 35, 0.45);

    @include mq(sm) {
      font-size: 1.35rem;
    }
  }

  &__label {
    color: $text-secondary;
    font-size: 0.8rem;

    @include mq(sm) {
      font-size: 0.88rem;
    }
  }
}
</style>
