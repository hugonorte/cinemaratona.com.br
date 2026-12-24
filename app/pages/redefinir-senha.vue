<script setup lang="ts">
import { evaluatePasswordRules } from '../../layers/api/server/lib/password'

/**
 * Página de redefinição de senha (destino do link enviado por e-mail em "Esqueci minha senha").
 * Limpa `?token=` da URL no client logo após ler para reduzir exposição no histórico/referrer.
 */
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const auth = useAuth()

useSeoMeta({
  title: () => t('auth.resetTitle'),
  robots: 'noindex, nofollow',
})

const token = ref(typeof route.query.token === 'string' ? route.query.token.trim() : '')
const password = ref('')
const passwordConfirm = ref('')
const showPassword = ref(false)
const showPasswordConfirm = ref(false)
const pending = ref(false)
const done = ref(false)
const passwordIssue = ref<'passwordWeak' | 'passwordMismatch' | null>(null)
const serverError = ref<string | null>(null)

const passwordRules = computed(() => evaluatePasswordRules(password.value))
const isPasswordStrong = computed(() => {
  const r = passwordRules.value
  return r.minLength && r.hasUppercase && r.hasNumber && r.hasSpecial
})
const hasConfirmMismatch = computed(() =>
  passwordConfirm.value.length > 0 && passwordConfirm.value !== password.value,
)

const passwordRuleItems = computed(() => [
  { key: 'minLength', label: t('auth.passwordRuleMinLength'), met: passwordRules.value.minLength },
  { key: 'hasUppercase', label: t('auth.passwordRuleUppercase'), met: passwordRules.value.hasUppercase },
  { key: 'hasNumber', label: t('auth.passwordRuleNumber'), met: passwordRules.value.hasNumber },
  { key: 'hasSpecial', label: t('auth.passwordRuleSpecial'), met: passwordRules.value.hasSpecial },
])

onMounted(() => {
  if (typeof route.query.token === 'string' && route.query.token.trim()) {
    token.value = route.query.token.trim()
    window.history.replaceState({}, '', route.path)
  }
})

watch([password, passwordConfirm], () => {
  passwordIssue.value = null
  serverError.value = null
})

async function submit() {
  passwordIssue.value = null
  serverError.value = null

  if (!isPasswordStrong.value) {
    passwordIssue.value = 'passwordWeak'
    return
  }
  if (password.value !== passwordConfirm.value) {
    passwordIssue.value = 'passwordMismatch'
    return
  }

  pending.value = true
  const res = await auth.resetPassword({
    token: token.value,
    password: password.value,
    password_confirmation: passwordConfirm.value,
  })
  pending.value = false

  if (!res.ok) {
    serverError.value = res.code === 'RATE_LIMITED'
      ? t('errors.RATE_LIMITED')
      : (res.message || t('auth.resetInvalidLink'))
    return
  }

  password.value = ''
  passwordConfirm.value = ''
  showPassword.value = false
  showPasswordConfirm.value = false
  done.value = true
}
</script>

<template>
  <section class="reset-page">
    <div class="reset-page__card">
      <h1 class="reset-page__title">
        {{ t('auth.resetTitle') }}
      </h1>

      <div v-if="done" class="reset-page__state">
        <p class="reset-page__success" data-cy="reset-success" role="status">
          {{ t('auth.resetSuccess') }}
        </p>
        <NuxtLink :to="localePath('/login')" class="reset-page__cta">
          <BaseButton block size="lg">
            {{ t('auth.goToLogin') }}
          </BaseButton>
        </NuxtLink>
      </div>

      <div v-else-if="!token" class="reset-page__state">
        <p class="reset-page__error" role="alert">
          {{ t('auth.resetInvalidLink') }}
        </p>
        <NuxtLink :to="localePath('/login')" class="reset-page__cta">
          <BaseButton block size="lg">
            {{ t('auth.goToLogin') }}
          </BaseButton>
        </NuxtLink>
      </div>

      <form v-else data-cy="reset-form" @submit.prevent="submit">
        <p class="reset-page__subtitle">
          {{ t('auth.resetSubtitle') }}
        </p>

        <FormField
          id="reset-password"
          v-model="password"
          :label="t('auth.newPassword')"
          :type="showPassword ? 'text' : 'password'"
          placeholder="••••••••"
          autocomplete="new-password"
          :aria-invalid="passwordIssue === 'passwordWeak' ? 'true' : undefined"
          data-cy="reset-password"
          required
        >
          <template #suffix>
            <button
              type="button"
              class="reset-page__password-toggle"
              :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
              :aria-pressed="showPassword"
              data-cy="reset-password-toggle"
              @click="showPassword = !showPassword"
            >
              <BaseIcon :name="showPassword ? 'eye-off' : 'eye'" :size="18" />
            </button>
          </template>
        </FormField>

        <div class="reset-page__password-rules" data-cy="password-rules" aria-live="polite">
          <p class="reset-page__password-rules-title">
            {{ t('auth.passwordRulesTitle') }}
          </p>
          <ul class="reset-page__password-rules-list">
            <li
              v-for="rule in passwordRuleItems"
              :key="rule.key"
              class="reset-page__password-rule"
              :class="{ 'reset-page__password-rule--met': rule.met }"
              :data-cy="`password-rule-${rule.key}`"
              :data-met="rule.met ? 'true' : 'false'"
            >
              <span class="reset-page__password-rule-icon" aria-hidden="true">
                <BaseIcon v-if="rule.met" name="check" :size="13" />
                <span v-else class="reset-page__password-rule-dot" />
              </span>
              <span>{{ rule.label }}</span>
            </li>
          </ul>
        </div>

        <div class="reset-page__confirm-group">
          <FormField
            id="reset-password-confirm"
            v-model="passwordConfirm"
            :label="t('auth.confirmNewPassword')"
            :type="showPasswordConfirm ? 'text' : 'password'"
            placeholder="••••••••"
            autocomplete="new-password"
            :aria-invalid="hasConfirmMismatch || passwordIssue === 'passwordMismatch' ? 'true' : undefined"
            data-cy="reset-password-confirm"
            required
          >
            <template #suffix>
              <button
                type="button"
                class="reset-page__password-toggle"
                :aria-label="showPasswordConfirm ? t('auth.hidePassword') : t('auth.showPassword')"
                :aria-pressed="showPasswordConfirm"
                data-cy="reset-password-confirm-toggle"
                @click="showPasswordConfirm = !showPasswordConfirm"
              >
                <BaseIcon :name="showPasswordConfirm ? 'eye-off' : 'eye'" :size="18" />
              </button>
            </template>
          </FormField>
          <p v-if="hasConfirmMismatch" class="reset-page__field-error" role="alert">
            {{ t('auth.passwordMismatch') }}
          </p>
        </div>

        <p v-if="passwordIssue || serverError" class="reset-page__error" data-cy="reset-error" role="alert">
          {{ passwordIssue ? t(`auth.${passwordIssue}`) : serverError }}
        </p>

        <BaseButton type="submit" block size="lg" :loading="pending" class="reset-page__submit" data-cy="reset-submit">
          {{ t('auth.resetSubmit') }}
        </BaseButton>
      </form>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.reset-page {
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
    margin-bottom: 8px;
    font-size: 1.35rem;
    font-weight: 700;
    color: $white;
  }

  &__subtitle {
    margin-bottom: 20px;
    font-size: 0.88rem;
    line-height: 1.45;
    color: $text-secondary;
  }

  &__confirm-group {
    margin-bottom: 14px;

    :deep(.form-field) {
      margin-bottom: 0;
    }
  }

  &__field-error {
    margin-top: 6px;
    font-size: 0.8rem;
    color: #ffb3b7;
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

    .reset-page__password-rule--met & {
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

  &__error {
    margin: 4px 0 14px;
    padding: 10px 12px;
    border: 1px solid rgba(229, 25, 35, 0.45);
    border-radius: 8px;
    background: rgba(229, 25, 35, 0.1);
    color: #ffb3b7;
    font-size: 0.85rem;
  }

  &__success {
    margin: 8px 0 16px;
    padding: 12px 14px;
    border: 1px solid rgba(110, 231, 183, 0.35);
    border-radius: 8px;
    background: rgba(110, 231, 183, 0.1);
    color: #a7f3d0;
    font-size: 0.88rem;
    line-height: 1.45;
  }

  &__cta {
    display: block;
    text-decoration: none;
  }

  &__submit {
    margin-top: 8px;
  }
}
</style>
