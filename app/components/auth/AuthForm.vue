<script setup lang="ts">
import type { AuthMode } from '~/composables/useAuthModal'
import type { AuthUser } from '~/composables/useAuth'
import { evaluatePasswordRules } from '../../../layers/api/server/lib/password'
import { normalizeUsername, registerNameIssue, registerUsernameIssue } from '../../../layers/api/server/lib/username'
import type { RegisterNameIssue, RegisterUsernameIssue } from '../../../layers/api/server/lib/username'

/**
 * Formulário de entrar/cadastrar, usado na página /login e no modal.
 * Mantém os atributos data-cy que os testes E2E usam.
 */
const mode = defineModel<AuthMode>('mode', { default: 'login' })
const emit = defineEmits<{ success: [user: AuthUser] }>()

const { t } = useI18n()
const route = useRoute()
const auth = useAuth()
const turnstileSiteKey = String(useRuntimeConfig().public.turnstileSiteKey ?? '').trim()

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

const firstName = ref('')
const lastName = ref('')
const username = ref('')
const email = ref('')
const password = ref('')
const passwordConfirm = ref('')
const showPassword = ref(false)
const showPasswordConfirm = ref(false)
const pending = ref(false)
const errorCode = ref<string | null>(initialOauthError)
const forgotMode = ref(false)
const forgotSent = ref(false)
// Validações locais do cadastro (espelham exatamente as regras do servidor).
const nameIssue = ref<RegisterNameIssue | null>(null)
const usernameIssue = ref<RegisterUsernameIssue | null>(null)
const passwordIssue = ref<'passwordWeak' | 'passwordMismatch' | null>(null)
const turnstileIssue = ref(false)
const turnstileToken = ref('')
const turnstileEl = ref<HTMLElement | null>(null)
let turnstileWidgetId: string | null = null

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

function getTurnstile(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile
}

let turnstileScriptPromise: Promise<void> | null = null
function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (getTurnstile()) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise
  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      turnstileScriptPromise = null
      reject(new Error('Falha ao carregar Cloudflare Turnstile'))
    }
    document.head.appendChild(script)
  })
  return turnstileScriptPromise
}

function removeTurnstileWidget() {
  if (turnstileWidgetId !== null) {
    getTurnstile()?.remove(turnstileWidgetId)
    turnstileWidgetId = null
  }
  turnstileToken.value = ''
}

async function mountTurnstileWidget() {
  if (!needsTurnstile.value) return
  await nextTick()
  if (!turnstileEl.value || !needsTurnstile.value) return
  removeTurnstileWidget()
  try {
    await loadTurnstileScript()
    if (!turnstileEl.value || !needsTurnstile.value) return
    const api = getTurnstile()
    if (!api) return
    turnstileWidgetId = api.render(turnstileEl.value, {
      sitekey: turnstileSiteKey,
      theme: 'dark',
      callback: (token: string) => {
        turnstileToken.value = token
        turnstileIssue.value = false
      },
      'expired-callback': () => {
        turnstileToken.value = ''
      },
      'error-callback': () => {
        turnstileToken.value = ''
      },
    })
  }
  catch {
    turnstileToken.value = ''
  }
}

type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'rate_limited'
const usernameStatus = ref<UsernameStatus>('idle')
const USERNAME_DEBOUNCE_MS = 500
let usernameCheckTimer: ReturnType<typeof setTimeout> | null = null
let usernameCheckSeq = 0

// Anti-bot do cadastro: campo-armadilha escondido e o tempo desde que o formulário apareceu.
const website = ref('')
const registerShownAt = ref<number | null>(null)

const isRegister = computed(() => mode.value === 'register')
const needsTurnstile = computed(() => Boolean(turnstileSiteKey) && (isRegister.value || (forgotMode.value && !forgotSent.value)))

const passwordRules = computed(() => evaluatePasswordRules(password.value))
const isPasswordStrong = computed(() => {
  const r = passwordRules.value
  return r.minLength && r.hasUppercase && r.hasNumber && r.hasSpecial
})
const hasConfirmMismatch = computed(() =>
  isRegister.value && passwordConfirm.value.length > 0 && passwordConfirm.value !== password.value,
)

const passwordRuleItems = computed(() => [
  { key: 'minLength', label: t('auth.passwordRuleMinLength'), met: passwordRules.value.minLength },
  { key: 'hasUppercase', label: t('auth.passwordRuleUppercase'), met: passwordRules.value.hasUppercase },
  { key: 'hasNumber', label: t('auth.passwordRuleNumber'), met: passwordRules.value.hasNumber },
  { key: 'hasSpecial', label: t('auth.passwordRuleSpecial'), met: passwordRules.value.hasSpecial },
])

function clearUsernameTimer() {
  if (usernameCheckTimer !== null) {
    clearTimeout(usernameCheckTimer)
    usernameCheckTimer = null
  }
}

function startRegisterTimer() {
  registerShownAt.value = isRegister.value ? performance.now() : null
}

// Conta a partir do client (não do SSR): no mount e ao trocar para a aba de cadastro.
onMounted(() => {
  startRegisterTimer()
  void mountTurnstileWidget()
})
onBeforeUnmount(() => {
  clearUsernameTimer()
  removeTurnstileWidget()
})

watch(mode, () => {
  forgotMode.value = false
  forgotSent.value = false
  errorCode.value = null
  nameIssue.value = null
  usernameIssue.value = null
  passwordIssue.value = null
  turnstileIssue.value = false
  usernameStatus.value = 'idle'
  clearUsernameTimer()
  removeTurnstileWidget()
  showPassword.value = false
  showPasswordConfirm.value = false
  startRegisterTimer()
  void mountTurnstileWidget()
})

watch(forgotMode, () => {
  forgotSent.value = false
  errorCode.value = null
  turnstileIssue.value = false
  removeTurnstileWidget()
  void mountTurnstileWidget()
})

function openForgotPassword() {
  forgotMode.value = true
}

function closeForgotPassword() {
  forgotMode.value = false
}

async function submitForgot() {
  errorCode.value = null
  turnstileIssue.value = false
  if (turnstileSiteKey && !turnstileToken.value) {
    turnstileIssue.value = true
    return
  }
  pending.value = true
  const res = await auth.requestPasswordReset({
    email: email.value,
    turnstile_token: turnstileToken.value || undefined,
  })
  pending.value = false
  if (!res.ok) {
    errorCode.value = res.code
    if (turnstileWidgetId !== null) {
      getTurnstile()?.reset(turnstileWidgetId)
      turnstileToken.value = ''
    }
    return
  }
  removeTurnstileWidget()
  forgotSent.value = true
}

const fullName = computed(() => `${firstName.value.trim()} ${lastName.value.trim()}`.trim())

watch([firstName, lastName], () => (nameIssue.value = null))
watch(password, () => {
  if (passwordIssue.value) passwordIssue.value = null
})
watch(passwordConfirm, () => {
  if (passwordIssue.value === 'passwordMismatch') passwordIssue.value = null
})

watch(username, (value) => {
  clearUsernameTimer()
  usernameCheckSeq += 1
  if (errorCode.value === 'USERNAME_TAKEN') errorCode.value = null

  if (!isRegister.value) return
  const normalized = normalizeUsername(value)
  if (!normalized) {
    usernameIssue.value = null
    usernameStatus.value = 'idle'
    return
  }

  const issue = registerUsernameIssue(normalized)
  usernameIssue.value = issue
  if (issue) {
    usernameStatus.value = 'idle'
    return
  }

  usernameStatus.value = 'checking'
  const seq = usernameCheckSeq
  usernameCheckTimer = setTimeout(async () => {
    const res = await auth.checkUsernameAvailability(normalized)
    if (seq !== usernameCheckSeq) return
    if (!res.ok) {
      usernameStatus.value = res.code === 'RATE_LIMITED' ? 'rate_limited' : 'idle'
      return
    }
    usernameStatus.value = res.available ? 'available' : 'taken'
  }, USERNAME_DEBOUNCE_MS)
})

const formErrorMessage = computed(() => {
  if (nameIssue.value) return t(`auth.${nameIssue.value}`)
  if (usernameIssue.value) return t(`auth.${usernameIssue.value}`)
  if (passwordIssue.value) return t(`auth.${passwordIssue.value}`)
  if (turnstileIssue.value) return t('auth.turnstileRequired')
  if (errorCode.value) return t(`errors.${errorCode.value}`)
  return null
})

async function submit() {
  errorCode.value = null
  nameIssue.value = isRegister.value ? registerNameIssue(fullName.value) : null
  if (nameIssue.value) return

  if (isRegister.value) {
    usernameIssue.value = registerUsernameIssue(username.value)
    if (usernameIssue.value) return

    if (usernameStatus.value === 'taken') {
      errorCode.value = 'USERNAME_TAKEN'
      return
    }

    if (!isPasswordStrong.value) {
      passwordIssue.value = 'passwordWeak'
      return
    }

    if (password.value !== passwordConfirm.value) {
      passwordIssue.value = 'passwordMismatch'
      return
    }

    if (turnstileSiteKey && !turnstileToken.value) {
      turnstileIssue.value = true
      return
    }
  }

  pending.value = true
  const result = isRegister.value
    ? await auth.register({
        name: fullName.value,
        username: normalizeUsername(username.value),
        email: email.value,
        password: password.value,
        password_confirmation: passwordConfirm.value,
        website: website.value,
        form_elapsed_ms: registerShownAt.value === null
          ? undefined
          : Math.round(performance.now() - registerShownAt.value),
        turnstile_token: turnstileToken.value || undefined,
      })
    : await auth.login(email.value, password.value)
  pending.value = false
  if (!result.ok) {
    errorCode.value = result.code
    if (result.code === 'USERNAME_TAKEN') usernameStatus.value = 'taken'
    if (isRegister.value && turnstileWidgetId !== null) {
      getTurnstile()?.reset(turnstileWidgetId)
      turnstileToken.value = ''
    }
    return
  }
  password.value = ''
  passwordConfirm.value = ''
  showPassword.value = false
  showPasswordConfirm.value = false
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

    <div v-if="forgotMode" class="auth-form__forgot">
      <h2 class="auth-form__forgot-title">
        {{ t('auth.forgotTitle') }}
      </h2>
      <p v-if="!forgotSent" class="auth-form__forgot-subtitle">
        {{ t('auth.forgotSubtitle') }}
      </p>

      <div v-if="forgotSent" class="auth-form__success" data-cy="forgot-success" role="status">
        {{ t('auth.forgotSent') }}
      </div>

      <form v-else data-cy="forgot-form" @submit.prevent="submitForgot">
        <FormField
          id="auth-forgot-email"
          v-model="email"
          :label="t('login.email')"
          type="email"
          placeholder="voce@email.com"
          autocomplete="email"
          inputmode="email"
          data-cy="forgot-email"
          required
        />

        <div
          v-if="turnstileSiteKey"
          ref="turnstileEl"
          class="auth-form__turnstile"
          data-cy="register-turnstile"
        />

        <p v-if="formErrorMessage" class="auth-form__error" data-cy="login-error" role="alert">
          {{ formErrorMessage }}
        </p>

        <BaseButton type="submit" block size="lg" :loading="pending" class="auth-form__submit" data-cy="forgot-submit">
          {{ t('auth.forgotSubmit') }}
        </BaseButton>
      </form>

      <button
        type="button"
        class="auth-form__text-link auth-form__forgot-back"
        data-cy="forgot-back"
        @click="closeForgotPassword"
      >
        {{ t('auth.backToLogin') }}
      </button>
    </div>

    <template v-else>
      <template v-if="isRegister">
      <a :href="googleAuthUrl" class="auth-form__google" data-cy="google-auth-btn">
        <svg class="auth-form__google-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.1-6.7-4.93H1.3v3.12A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.58H1.3a12 12 0 0 0 0 10.84l4-3.12Z" />
          <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.58l4 3.12c.94-2.83 3.58-4.93 6.7-4.93Z" />
        </svg>
        <span>{{ t('auth.continueWithGoogle') }}</span>
      </a>

      <div class="auth-form__divider" role="separator">
        <span>{{ t('auth.or') }}</span>
      </div>
    </template>

    <form data-cy="login-form" @submit.prevent="submit">
      <FormField
        v-if="isRegister"
        id="auth-first-name"
        v-model="firstName"
        :label="t('auth.firstName')"
        :placeholder="t('auth.firstNamePlaceholder')"
        autocomplete="given-name"
        required
        maxlength="120"
        :aria-invalid="nameIssue ? 'true' : undefined"
        data-cy="register-first-name"
      />

      <FormField
        v-if="isRegister"
        id="auth-last-name"
        v-model="lastName"
        :label="t('auth.lastName')"
        :placeholder="t('auth.lastNamePlaceholder')"
        autocomplete="family-name"
        required
        maxlength="120"
        :aria-invalid="nameIssue ? 'true' : undefined"
        data-cy="register-last-name"
      />

      <div v-if="isRegister" class="auth-form__username-group">
        <FormField
          id="auth-username"
          v-model="username"
          :label="t('auth.username')"
          :placeholder="t('auth.usernamePlaceholder')"
          :hint="t('auth.usernameHint')"
          autocomplete="username"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          required
          maxlength="30"
          :aria-invalid="usernameIssue || usernameStatus === 'taken' ? 'true' : undefined"
          data-cy="register-username"
        />
        <p
          v-if="usernameIssue"
          class="auth-form__field-status auth-form__field-status--error"
          data-cy="username-status"
          role="alert"
        >
          {{ t(`auth.${usernameIssue}`) }}
        </p>
        <p
          v-else-if="usernameStatus === 'checking'"
          class="auth-form__field-status auth-form__field-status--muted"
          data-cy="username-status"
          aria-live="polite"
        >
          {{ t('auth.usernameChecking') }}
        </p>
        <p
          v-else-if="usernameStatus === 'available'"
          class="auth-form__field-status auth-form__field-status--ok"
          data-cy="username-status"
          aria-live="polite"
        >
          <BaseIcon name="check" :size="14" />
          <span>{{ t('auth.usernameAvailable') }}</span>
        </p>
        <p
          v-else-if="usernameStatus === 'taken'"
          class="auth-form__field-status auth-form__field-status--error"
          data-cy="username-status"
          role="alert"
        >
          {{ t('auth.usernameTaken') }}
        </p>
        <p
          v-else-if="usernameStatus === 'rate_limited'"
          class="auth-form__field-status auth-form__field-status--error"
          data-cy="username-status"
          role="alert"
        >
          {{ t('errors.RATE_LIMITED') }}
        </p>
      </div>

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
        :autocomplete="isRegister ? 'email' : 'username'"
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
        :aria-invalid="passwordIssue === 'passwordWeak' ? 'true' : undefined"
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

      <div v-if="!isRegister" class="auth-form__forgot-row">
        <button
          type="button"
          class="auth-form__text-link"
          data-cy="forgot-password-link"
          @click="openForgotPassword"
        >
          {{ t('auth.forgotPassword') }}
        </button>
      </div>

      <div v-if="isRegister" class="auth-form__password-rules" data-cy="password-rules" aria-live="polite">
        <p class="auth-form__password-rules-title">
          {{ t('auth.passwordRulesTitle') }}
        </p>
        <ul class="auth-form__password-rules-list">
          <li
            v-for="rule in passwordRuleItems"
            :key="rule.key"
            class="auth-form__password-rule"
            :class="{ 'auth-form__password-rule--met': rule.met }"
            :data-cy="`password-rule-${rule.key}`"
            :data-met="rule.met ? 'true' : 'false'"
          >
            <span class="auth-form__password-rule-icon" aria-hidden="true">
              <BaseIcon v-if="rule.met" name="check" :size="13" />
              <span v-else class="auth-form__password-rule-dot" />
            </span>
            <span>{{ rule.label }}</span>
          </li>
        </ul>
      </div>

      <div v-if="isRegister" class="auth-form__password-confirm-group">
        <FormField
          id="auth-password-confirm"
          v-model="passwordConfirm"
          :label="t('auth.passwordConfirm')"
          :type="showPasswordConfirm ? 'text' : 'password'"
          placeholder="••••••••"
          autocomplete="new-password"
          :aria-invalid="hasConfirmMismatch || passwordIssue === 'passwordMismatch' ? 'true' : undefined"
          data-cy="register-password-confirm"
          required
        >
          <template #suffix>
            <button
              type="button"
              class="auth-form__password-toggle"
              :aria-label="showPasswordConfirm ? t('auth.hidePassword') : t('auth.showPassword')"
              :aria-pressed="showPasswordConfirm"
              data-cy="register-password-confirm-toggle"
              @click="showPasswordConfirm = !showPasswordConfirm"
            >
              <BaseIcon :name="showPasswordConfirm ? 'eye-off' : 'eye'" :size="18" />
            </button>
          </template>
        </FormField>
        <p
          v-if="hasConfirmMismatch"
          class="auth-form__field-status auth-form__field-status--error"
          data-cy="password-confirm-error"
          role="alert"
        >
          {{ t('auth.passwordMismatch') }}
        </p>
      </div>

      <div
        v-if="isRegister && turnstileSiteKey"
        ref="turnstileEl"
        class="auth-form__turnstile"
        data-cy="register-turnstile"
      />

      <p v-if="formErrorMessage" class="auth-form__error" data-cy="login-error" role="alert">
        {{ formErrorMessage }}
      </p>

      <BaseButton type="submit" block size="lg" :loading="pending" class="auth-form__submit" data-cy="login-submit">
        {{ isRegister ? t('auth.registerSubmit') : t('auth.loginSubmit') }}
      </BaseButton>
    </form>

    <template v-if="!isRegister">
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
    </template>
    </template>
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

  &__username-group,
  &__password-confirm-group {
    margin-bottom: 14px;

    :deep(.form-field) {
      margin-bottom: 0;
    }
  }

  &__field-status {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
    font-size: 0.8rem;
    line-height: 1.35;

    &--muted {
      color: $text-muted;
    }

    &--ok {
      color: #6ee7b7;
    }

    &--error {
      color: #ffb3b7;
    }
  }

  &__password-rules {
    margin: -4px 0 14px;
    padding: 10px 12px;
    border: 1px solid $border-strong;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.03);
  }

  &__password-rules-title {
    margin-bottom: 8px;
    font-size: 0.78rem;
    font-weight: 600;
    color: $text-secondary;
  }

  &__password-rules-list {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__password-rule {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8rem;
    color: $text-muted;
    transition: color 0.2s ease;

    &--met {
      color: #6ee7b7;
    }
  }

  &__password-rule-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    flex-shrink: 0;

    .auth-form__password-rule--met & {
      background: rgba(110, 231, 183, 0.18);
      color: #6ee7b7;
    }
  }

  &__password-rule-dot {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: currentColor;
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

  &__forgot-row {
    display: flex;
    justify-content: flex-end;
    margin: -6px 0 14px;
  }

  &__text-link {
    padding: 0;
    border: none;
    background: transparent;
    color: $text-secondary;
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
    transition: color 0.2s ease;

    &:hover {
      color: $white;
    }

    &:focus-visible {
      outline: 2px solid $red-primary;
      outline-offset: 2px;
      border-radius: 4px;
    }
  }

  &__forgot {
    padding-top: 4px;
  }

  &__forgot-title {
    margin-bottom: 6px;
    font-size: 1.05rem;
    font-weight: 700;
    color: $white;
  }

  &__forgot-subtitle {
    margin-bottom: 16px;
    font-size: 0.86rem;
    line-height: 1.45;
    color: $text-secondary;
  }

  &__forgot-back {
    display: block;
    margin: 16px auto 0;
  }

  &__success {
    margin: 8px 0 14px;
    padding: 12px 14px;
    border: 1px solid rgba(110, 231, 183, 0.35);
    border-radius: 8px;
    background: rgba(110, 231, 183, 0.1);
    color: #a7f3d0;
    font-size: 0.86rem;
    line-height: 1.45;
  }

  &__turnstile {
    display: flex;
    justify-content: center;
    margin: 4px 0 14px;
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
