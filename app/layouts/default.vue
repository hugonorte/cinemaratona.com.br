<script setup lang="ts">
/** Layout padrão: cabeçalho, conteúdo, rodapé e os elementos globais (modais e toast). */
const authModal = useAuthModal()
const drawerOpen = useState('ui:drawer:open', () => false)
const reviewOpen = useState('ui:reviewModal:open', () => false)
const recommendOpen = useState('ui:recommendModal:open', () => false)
const rankingSearchOpen = useState('ui:rankingSearch:open', () => false)
const inviteOpen = useState('ui:invite:open', () => false)
const watchlist = useWatchlist()

// Trava a rolagem do fundo com modal aberto ou menu mobile aberto.
const locked = computed(() => authModal.isOpen.value || reviewOpen.value || recommendOpen.value || rankingSearchOpen.value || inviteOpen.value || drawerOpen.value)
useHead({ bodyAttrs: { class: computed(() => (locked.value ? 'is-scroll-locked' : '')) } })

// Marcador para os testes E2E só interagirem depois da hidratação (cy.hydrated()).
const hydrated = ref(false)
onMounted(() => {
  hydrated.value = true
  void watchlist.ensureLoaded()
})
</script>

<template>
  <div class="layout">
    <a href="#conteudo" class="layout__skip">{{ $t('a11y.skipToContent') }}</a>
    <AppHeader />
    <main id="conteudo" class="layout__main" :data-hydrated="hydrated">
      <slot />
    </main>
    <AppFooter />
    <AuthModal />
    <AppToast />
  </div>
</template>

<style lang="scss" scoped>
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;

  &__main {
    flex: 1;
  }

  &__skip {
    @include visually-hidden;

    &:focus {
      position: fixed;
      top: 8px;
      left: 8px;
      z-index: $z-toast;
      width: auto;
      height: auto;
      margin: 0;
      padding: 10px 16px;
      clip: auto;
      border-radius: $radius-sm;
      background: $red-primary;
      color: $white;
      font-weight: 600;
    }
  }
}
</style>
