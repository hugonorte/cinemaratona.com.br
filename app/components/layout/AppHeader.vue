<script setup lang="ts">
/** Cabeçalho fixo: logo + menu (gaveta no celular; links e ações inline a partir de md). */
const { t } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const profilePath = useProfilePath()
const links = useNavLinks()
const { user } = useAuth()
const authModal = useAuthModal()
const drawerOpen = useState('ui:drawer:open', () => false)

const scrolled = ref(false)
function onScroll() {
  scrolled.value = window.scrollY > 24
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

// Fecha a gaveta ao navegar
watch(() => route.fullPath, () => (drawerOpen.value = false))

const signOut = useSignOut()
async function onSignOut() {
  drawerOpen.value = false
  await signOut()
}

function openAuth(mode: 'login' | 'register') {
  drawerOpen.value = false
  authModal.open(mode)
}

// Link ativo: Início (sem âncora), Meu perfil (o próprio perfil) e Dica rápida.
const isHomeActive = (key: string) =>
  (key === 'home' && route.path === localePath('/') && !route.hash)
  || (key === 'profile' && !!user.value && route.path === localePath(`/perfil/${encodeURIComponent(user.value.username)}`))
  || (key === 'quickTip' && route.path === localePath('/dica-rapida'))
</script>

<template>
  <header class="app-header" :class="{ 'app-header--scrolled': scrolled || drawerOpen }">
    <div class="container app-header__inner">
      <BrandLogo />

      <nav class="app-header__nav" :aria-label="t('nav.main')">
        <ul class="app-header__links">
          <li v-for="link in links" :key="link.key">
            <NuxtLink :to="link.to" class="app-header__link" :class="{ 'app-header__link--active': isHomeActive(link.key) }">
              {{ t(`nav.${link.key}`) }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="app-header__actions">
        <UserMenu v-if="user" />
        <template v-else>
          <BaseButton variant="outline" data-cy="header-login" @click="openAuth('login')">
            {{ t('login.submit') }}
          </BaseButton>
          <BaseButton @click="openAuth('register')">
            {{ t('auth.register') }}
          </BaseButton>
        </template>
        <LanguageSwitcher />
      </div>

      <!-- Lupa (todas as telas) + menu hamburguer (até md), juntos à direita. -->
      <div class="app-header__tools">
        <HeaderSearch />
        <button
          type="button"
          class="app-header__toggle"
          :aria-label="drawerOpen ? t('a11y.closeMenu') : t('a11y.openMenu')"
          :aria-expanded="drawerOpen"
          aria-controls="mobile-drawer"
          @click="drawerOpen = !drawerOpen"
        >
          <BaseIcon :name="drawerOpen ? 'close' : 'menu'" :size="22" />
        </button>
      </div>
    </div>

    <Transition name="app-header-drawer">
      <div v-show="drawerOpen" id="mobile-drawer" class="app-header__drawer">
        <nav :aria-label="t('nav.main')">
          <ul>
            <li v-for="link in links" :key="link.key">
              <NuxtLink :to="link.to" class="app-header__drawer-link" @click="drawerOpen = false">
                {{ t(`nav.${link.key}`) }}
              </NuxtLink>
            </li>
          </ul>
        </nav>

        <div v-if="user" class="app-header__drawer-actions">
          <BaseButton variant="outline" :to="profilePath(user.username)">
            {{ t('nav.profile') }}
          </BaseButton>
          <BaseButton @click="onSignOut">
            {{ t('me.logout') }}
          </BaseButton>
        </div>
        <div v-else class="app-header__drawer-actions">
          <BaseButton variant="outline" @click="openAuth('login')">
            {{ t('login.submit') }}
          </BaseButton>
          <BaseButton @click="openAuth('register')">
            {{ t('auth.register') }}
          </BaseButton>
        </div>

        <LanguageSwitcher inline />
      </div>
    </Transition>
  </header>
</template>

<style lang="scss" scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: $z-header;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(7, 6, 8, 0.82);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  transition:
    background $transition,
    box-shadow $transition;

  &--scrolled {
    background: rgba(7, 6, 8, 0.95);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.55);
  }

  &__inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    height: $header-height;

    @include mq(md) {
      height: $header-height-md;
    }
  }

  // Mobile first: links e ações ficam na gaveta até md.
  &__nav,
  &__actions {
    display: none;

    @include mq(md) {
      display: flex;
    }
  }

  &__links {
    display: flex;
    align-items: center;
    gap: 24px;
  }

  &__link {
    position: relative;
    padding: 6px 0;
    color: $text-secondary;
    font-size: 0.9rem;
    font-weight: 500;
    white-space: nowrap;
    transition: color $transition;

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

    &:hover,
    &--active {
      color: $white;

      &::after {
        width: 100%;
      }
    }
  }

  &__actions {
    flex-shrink: 0;
    align-items: center;
    gap: 12px;
  }

  &__tools {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 8px;
  }

  &__toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border: 1px solid $border-subtle;
    border-radius: 8px;
    color: $white;

    @include mq(md) {
      display: none;
    }
  }

  &__drawer {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: $z-drawer;
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-height: calc(100dvh - #{$header-height});
    overflow-y: auto;
    padding: 12px $container-gutter 28px;
    border-bottom: 1px solid $border-subtle;
    background: rgba(10, 8, 12, 0.98);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);

    @include mq(md) {
      display: none !important;
    }
  }

  &__drawer-link {
    display: block;
    padding: 12px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    color: $text-secondary;
    font-size: 1rem;
    font-weight: 500;

    &:hover {
      color: $white;
    }
  }

  &__drawer-actions {
    display: flex;
    gap: 12px;

    > * {
      flex: 1;
    }
  }
}

.app-header-drawer-enter-active,
.app-header-drawer-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.25s $ease-out;
}

.app-header-drawer-enter-from,
.app-header-drawer-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
