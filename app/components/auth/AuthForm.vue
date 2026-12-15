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
const auth = useAuth()

const name = ref('')
const email = ref('')
const password = ref('')
const pending = ref(false)
const errorCode = ref<string | null>(null)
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
        type="password"
        placeholder="••••••••"
        :autocomplete="isRegister ? 'new-password' : 'current-password'"
        :hint="isRegister ? t('auth.passwordHint') : undefined"
        data-cy="login-password"
        required
      />

      <p v-if="nameIssue || errorCode" class="auth-form__error" data-cy="login-error" role="alert">
        {{ nameIssue ? t(`auth.${nameIssue}`) : t(`errors.${errorCode}`) }}
      </p>

      <BaseButton type="submit" block size="lg" :loading="pending" class="auth-form__submit" data-cy="login-submit">
        {{ isRegister ? t('auth.registerSubmit') : t('login.submit') }}
      </BaseButton>
    </form>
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
