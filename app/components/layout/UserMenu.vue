<script setup lang="ts">
/** Menu da conta no cabeçalho (estado logado): avatar + atalhos do perfil + sair. */
const { t } = useI18n()
const profilePath = useProfilePath()
const { user } = useAuth()
const signOut = useSignOut()
const root = ref<HTMLElement | null>(null)
const { open, toggle, close } = useDropdown(root)

async function onSignOut() {
  close()
  await signOut()
}
</script>

<template>
  <div v-if="user" ref="root" class="user-menu" :class="{ 'user-menu--open': open }">
    <button
      type="button"
      class="user-menu__button"
      aria-haspopup="true"
      :aria-expanded="open"
      :aria-label="t('nav.accountMenu')"
      data-cy="account-menu"
      @click="toggle"
    >
      <UserAvatar :name="user.name" :size="32" />
      <BaseIcon name="chevron-down" :size="12" />
    </button>

    <ul class="user-menu__list">
      <li class="user-menu__name">
        {{ user.name }}
      </li>
      <li>
        <NuxtLink :to="profilePath(user.username)" class="user-menu__item" :tabindex="open ? 0 : -1" data-cy="menu-profile" @click="close">
          {{ t('nav.profile') }}
        </NuxtLink>
      </li>
      <li>
        <NuxtLink :to="profilePath(user.username, 'favoritos')" class="user-menu__item" :tabindex="open ? 0 : -1" @click="close">
          {{ t('nav.myFavorites') }}
        </NuxtLink>
      </li>
      <li class="user-menu__divider" role="separator" />
      <li>
        <button type="button" class="user-menu__item" :tabindex="open ? 0 : -1" data-cy="logout" @click="onSignOut">
          {{ t('me.logout') }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.user-menu {
  position: relative;

  &__button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 3px 10px 3px 3px;
    border: 1px solid $border-subtle;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.03);
    color: $text-secondary;
    transition: all $transition;

    :deep(.user-avatar) {
      border-width: 1px;
    }

    @include hover {
      border-color: $border-hover;
      color: $white;
    }
  }

  &--open &__button {
    border-color: $border-hover;
    color: $white;
  }

  &__list {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: $z-menu;
    min-width: 200px;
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

  &--open &__list {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  &__name {
    padding: 8px 10px 6px;
    overflow: hidden;
    color: $white;
    font-size: 0.85rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__item {
    display: flex;
    width: 100%;
    padding: 8px 10px;
    border-radius: 5px;
    color: $text-secondary;
    font-size: 0.85rem;
    text-align: left;
    transition:
      background 0.15s ease,
      color 0.15s ease;

    &:hover,
    &:focus-visible {
      background: rgba(229, 25, 35, 0.15);
      color: $white;
    }
  }

  &__divider {
    margin: 6px 4px;
    border-top: 1px solid $border-subtle;
  }
}
</style>
