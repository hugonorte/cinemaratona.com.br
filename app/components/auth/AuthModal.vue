<script setup lang="ts">
import type { AuthUser } from '~/composables/useAuth'

/** Modal global de entrar/cadastrar. Após o login, aplica o idioma preferido do usuário. */
const { t, locale, setLocale } = useI18n()
const { isOpen, mode, close } = useAuthModal()
const { userLocale } = useAuth()
const switchLocalePath = useSwitchLocalePath()
const toast = useToast()
const watchlist = useWatchlist()

async function onSuccess(user: AuthUser) {
  close()
  toast.show(t('toast.welcome', { name: user.name }))
  void watchlist.ensureLoaded()
  // A preferência de idioma do usuário vence o idioma da URL (seção 8.1).
  const preferred = userLocale.value
  if (preferred && preferred !== locale.value) {
    const target = switchLocalePath(preferred)
    await setLocale(preferred)
    await navigateTo(target)
  }
}
</script>

<template>
  <BaseModal :open="isOpen" labelledby="auth-modal-title" @close="close">
    <BrandLogo :height="22" :link="false" />
    <h2 id="auth-modal-title" class="auth-modal__title">
      {{ mode === 'register' ? t('auth.registerTitle') : t('auth.loginTitle') }}
    </h2>
    <AuthForm v-model:mode="mode" @success="onSuccess" />
  </BaseModal>
</template>

<style lang="scss" scoped>
.auth-modal__title {
  margin-top: 10px;
  padding-right: 36px;
  font-family: $font-heading;
  font-size: 1.2rem;
}
</style>
