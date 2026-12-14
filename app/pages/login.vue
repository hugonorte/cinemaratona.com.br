<script setup lang="ts">
import type { AuthMode } from '~/composables/useAuthModal'
import type { AuthUser } from '~/composables/useAuth'
import { fromGraphqlLocale } from '../../layers/api/server/lib/locale'

/**
 * Página de entrar/cadastrar (também é o destino de quem acessa área logada sem sessão).
 * `?cadastro` abre direto no cadastro (link do convite de amigo).
 */
const { t, setLocale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const { user } = useAuth()
const mode = ref<AuthMode>('cadastro' in route.query ? 'register' : 'login')

useSeoMeta({ title: () => t('login.title') })

// Quem já está logado não precisa desta página.
if (user.value) await navigateTo(localePath(`/perfil/${user.value.username}`))

async function onSuccess(loggedUser: AuthUser) {
  // Interface e dados no idioma preferido do usuário (seção 8.1).
  const userLocale = loggedUser.locale ? fromGraphqlLocale(loggedUser.locale) : null
  if (userLocale) await setLocale(userLocale)
  await navigateTo(localePath(`/perfil/${loggedUser.username}`, userLocale ?? undefined))
}
</script>

<template>
  <section class="login-page">
    <div class="login-page__card">
      <BrandLogo :height="22" :link="false" />
      <h1 class="login-page__title">{{ t('login.title') }}</h1>
      <p class="login-page__subtitle">
        {{ mode === 'register' ? t('auth.registerTitle') : t('auth.loginTitle') }}
      </p>
      <AuthForm v-model:mode="mode" @success="onSuccess" />
    </div>
  </section>
</template>

<style lang="scss" scoped>
.login-page {
  display: flex;
  justify-content: center;
  padding: 32px $container-gutter 56px;

  @include mq(md) {
    padding: 64px $container-gutter-md 88px;
  }

  &__card {
    width: 100%;
    max-width: 440px;
    padding: 28px 20px;
    border: 1px solid $border-strong;
    border-radius: $radius-lg;
    background: $bg-elevated;
    box-shadow:
      0 24px 64px rgba(0, 0, 0, 0.6),
      0 0 32px rgba(229, 25, 35, 0.15);

    @include mq(sm) {
      padding: 32px 28px;
    }
  }

  &__title {
    margin-top: 14px;
    font-family: $font-heading;
    font-size: 1.5rem;
    font-weight: 700;
  }

  &__subtitle {
    margin-top: 4px;
    color: $text-secondary;
    font-size: 0.9rem;
  }
}
</style>
