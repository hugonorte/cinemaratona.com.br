<script setup lang="ts">
import type { AuthMode } from '~/composables/useAuthModal'
import type { AuthUser } from '~/composables/useAuth'
import { registerNameIssue } from '../../../layers/api/server/lib/username'
import type { RegisterNameIssue } from '../../../layers/api/server/lib/username'

/**
 * Formulário de entrar/cadastrar, usado na página /login e no modal.
 * Mantém os atributos data-cy que os testes E2E usam.
 */
const mode = defineModel<AuthMode>('mode', { default: 'login' })
const emit = defineEmits<{ success: [user: AuthUser] }>()

const { t } = useI18n()
const route = useRoute()
const auth = useAuth()

const OAUTH_ERROR_CODES = new Set([
  'oauth_cancelled',
  'oauth_email_exists',
  'oauth_invalid_state',
  'oauth_not_configured',
  'oauth_failed',
])

const initialOauthError = typeof route.query.auth_error === 'string' && OAUTH_ERROR_CODES.has(route.query.auth_error)
  ? route.query.auth_error
  : null

const googleAuthUrl = computed(() => {
  const isLoginPage = route.path === '/login' || route.path.endsWith('/login')
  const target = isLoginPage ? '/' : route.fullPath
  return `/api/auth/google?redirect=${encodeURIComponent(target)}`
})

const name = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const pending = ref(false)
const errorCode = ref<string | null>(initialOauthError)
// Mesma regra do servidor: nome e username gerado com ao menos 3 caracteres.
const nameIssue = ref<RegisterNameIssue | null>(null)

// Anti-bot do cadastro: campo-armadilha escondido e o tempo desde que o formulário apareceu.
const website = ref('')
const registerShownAt = ref<number | null>(null)

const isRegister = computed(() => mode.value === 'register')

function startRegisterTimer() {
  registerShownAt.value = isRegister.value ? performance.now() : null
}

// Conta a partir do client (não do SSR): no mount e ao trocar para a aba de cadastro.
onMounted(startRegisterTimer)
watch(mode, () => {
  errorCode.value = null
  nameIssue.value = null
  showPassword.value = false
  startRegisterTimer()
})
watch(name, () => (nameIssue.value = null))

async function submit() {
  errorCode.value = null
  nameIssue.value = isRegister.value ? registerNameIssue(name.value) : null
  if (nameIssue.value) return
  pending.value = true
  const result = isRegister.value
    ? await auth.register({
        name: name.value,
        email: email.value,
        password: password.value,
        website: website.value,
        form_elapsed_ms: registerShownAt.value === null
          ? undefined
          : Math.round(performance.now() - registerShownAt.value),
      })
    : await auth.login(email.value, password.value)
  pending.value = false
  if (!result.ok) {
    errorCode.value = result.code
    return
  }
  password.value = ''
  showPassword.value = false
  emit('success', result.user)
}
</script>

<template>
  <div class="auth-form">
    <div class="auth-form__tabs" role="tablist" :aria-label="t('auth.chooseMode')">
      <button
        type="button"
        role="tab"
        class="auth-form__tab"
        :class="{ 'auth-form__tab--active': isRegister }"
        :aria-selected="isRegister"
        @click="mode = 'register'"
      >
        {{ t('auth.register') }}
      </button>
      <button
        type="button"
        role="tab"
        class="auth-form__tab"
        :class="{ 'auth-form__tab--active': !isRegister }"
        :aria-selected="!isRegister"
        @click="mode = 'login'"
      >
        {{ t('login.submit') }}
      </button>
    </div>

    <form data-cy="login-form" @submit.prevent="submit">
      <FormField
        v-if="isRegister"
        id="auth-name"
        v-model="name"
        :label="t('auth.name')"
        :placeholder="t('auth.namePlaceholder')"
        autocomplete="name"
        required
        maxlength="255"
        :aria-invalid="nameIssue ? 'true' : undefined"
        data-cy="register-name"
      />
      <!-- Honeypot: fora da tela e fora do Tab/leitor de tela; pessoas não preenchem, bots sim. -->
      <div v-if="isRegister" class="auth-form__trap" aria-hidden="true">
        <label for="auth-website">{{ t('auth.website') }}</label>
        <input
          id="auth-website"
          v-model="website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          data-cy="register-website"
        >
      </div>
      <FormField
        id="auth-email"
        v-model="email"
        :label="t('login.email')"
        type="email"
        placeholder="voce@email.com"
        autocomplete="username"
        inputmode="email"
        data-cy="login-email"
        required
      />
      <FormField
        id="auth-password"
        v-model="password"
        :label="t('login.password')"
        :type="showPassword ? 'text' : 'password'"
        placeholder="••••••••"
        :autocomplete="isRegister ? 'new-password' : 'current-password'"
        :hint="isRegister ? t('auth.passwordHint') : undefined"
        data-cy="login-password"
        required
      >
        <template #suffix>
          <button
            type="button"
            class="auth-form__password-toggle"
            :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
            :aria-pressed="showPassword"
            data-cy="login-password-toggle"
            @click="showPassword = !showPassword"
          >
            <BaseIcon :name="showPassword ? 'eye-off' : 'eye'" :size="18" />
          </button>
        </template>
      </FormField>

      <p v-if="nameIssue || errorCode" class="auth-form__error" data-cy="login-error" role="alert">
        {{ nameIssue ? t(`auth.${nameIssue}`) : t(`errors.${errorCode}`) }}
      </p>

      <BaseButton type="submit" block size="lg" :loading="pending" class="auth-form__submit" data-cy="login-submit">
        {{ isRegister ? t('auth.registerSubmit') : t('auth.loginSubmit') }}
      </BaseButton>
    </form>

    <div class="auth-form__divider" role="separator">
      <span>{{ t('auth.or') }}</span>
    </div>

    <a :href="googleAuthUrl" class="auth-form__google" data-cy="google-auth-btn">
      <svg class="auth-form__google-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.1-6.7-4.93H1.3v3.12A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.58H1.3a12 12 0 0 0 0 10.84l4-3.12Z" />
        <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.58l4 3.12c.94-2.83 3.58-4.93 6.7-4.93Z" />
      </svg>
      <span>{{ t('auth.continueWithGoogle') }}</span>
    </a>
  </div>
</template>

<style lang="scss" scoped>
.auth-form {
  &__tabs {
    display: flex;
    gap: 8px;
    margin: 18px 0 22px;
    padding: 4px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
  }

  &__tab {
    flex: 1;
    min-height: 40px;
    padding: 9px;
    border-radius: $radius-sm;
    color: $text-secondary;
    font-size: 0.88rem;
    font-weight: 600;
    transition: all 0.2s ease;

    &--active {
      background: $red-primary;
      color: $white;
    }
  }

  &__password-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 36px;
    min-height: 36px;
    padding: 0;
    border: none;
    border-radius: $radius-sm;
    background: transparent;
    color: $text-secondary;
    cursor: pointer;
    transition: color 0.2s ease;

    &:hover {
      color: $text-muted;
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 2px;
    }
  }

  &__error {
    margin: 4px 0 12px;
    padding: 10px 12px;
    border: 1px solid rgba(229, 25, 35, 0.45);
    border-radius: 8px;
    background: rgba(229, 25, 35, 0.1);
    color: #ffb3b7;
    font-size: 0.85rem;
  }

  &__submit {
    margin-top: 8px;
  }

  &__divider {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 18px 0;
    color: $text-secondary;
    font-size: 0.82rem;

    &::before,
    &::after {
      content: '';
      flex: 1;
      height: 1px;
      background: $border-strong;
    }
  }

  &__google {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: 100%;
    min-height: 46px;
    padding: 10px 16px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    background: rgba(255, 255, 255, 0.04);
    color: $white;
    font-size: 0.92rem;
    font-weight: 600;
    text-decoration: none;
    transition: background 0.2s ease, border-color 0.2s ease;

    &:hover {
      border-color: rgba(255, 255, 255, 0.3);
      background: rgba(255, 255, 255, 0.09);
    }
  }

  &__google-icon {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
  }

  // Fora da tela em vez de display:none, que alguns bots reconhecem e pulam.
  &__trap {
    position: absolute;
    left: -10000px;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
}
</style>
