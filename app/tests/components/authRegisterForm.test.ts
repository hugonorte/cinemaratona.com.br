import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('formulário de cadastro: username, confirmação de senha e regras de senha forte', () => {
  it('AuthForm exibe Nome, Sobrenome e Nome de usuário no Cinemaratona nessa ordem, com formato e disponibilidade', () => {
    const authForm = read('app/components/auth/AuthForm.vue')

    expect(authForm).toContain('data-cy="register-first-name"')
    expect(authForm).toContain('data-cy="register-last-name"')
    expect(authForm).toContain('data-cy="register-username"')
    expect(authForm.indexOf('data-cy="register-first-name"')).toBeLessThan(authForm.indexOf('data-cy="register-last-name"'))
    expect(authForm.indexOf('data-cy="register-last-name"')).toBeLessThan(authForm.indexOf('data-cy="register-username"'))
    expect(authForm).toContain('auth.usernameHint')
    expect(authForm).toContain('checkUsernameAvailability')
    expect(authForm).toContain('data-cy="username-status"')
    expect(authForm).toContain('registerUsernameIssue')
  })

  it('AuthForm possui confirmação de senha com toggle de visibilidade independente (olho aberto/fechado)', () => {
    const authForm = read('app/components/auth/AuthForm.vue')

    expect(authForm).toContain('const passwordConfirm = ref(\'\')')
    expect(authForm).toContain('const showPasswordConfirm = ref(false)')
    expect(authForm).toContain('data-cy="register-password-confirm"')
    expect(authForm).toContain('data-cy="register-password-confirm-toggle"')
    expect(authForm).toContain(':type="showPasswordConfirm ? \'text\' : \'password\'"')
    expect(authForm).toContain(':name="showPasswordConfirm ? \'eye-off\' : \'eye\'"')
    expect(authForm).toContain(':aria-pressed="showPasswordConfirm"')
    expect(authForm).toContain('showPasswordConfirm.value = false')
  })

  it('AuthForm exibe o painel dinâmico com as 4 regras de senha forte', () => {
    const authForm = read('app/components/auth/AuthForm.vue')

    expect(authForm).toContain('evaluatePasswordRules')
    expect(authForm).toContain('data-cy="password-rules"')
    expect(authForm).toContain('auth.passwordRuleMinLength')
    expect(authForm).toContain('auth.passwordRuleUppercase')
    expect(authForm).toContain('auth.passwordRuleNumber')
    expect(authForm).toContain('auth.passwordRuleSpecial')
  })

  it.each(['pt-BR', 'en-US', 'es-ES'])('locale %s contém todas as chaves de username, confirmação e regras de senha', (locale) => {
    const json = JSON.parse(read(`i18n/locales/${locale}.json`)) as {
      auth?: Record<string, string>
      errors?: Record<string, string>
    }

    expect(json.auth?.firstName).toBeTruthy()
    expect(json.auth?.firstNamePlaceholder).toBeTruthy()
    expect(json.auth?.lastName).toBeTruthy()
    expect(json.auth?.lastNamePlaceholder).toBeTruthy()
    expect(json.auth?.username).toBeTruthy()
    expect(json.auth?.usernamePlaceholder).toBeTruthy()
    expect(json.auth?.usernameHint).toBeTruthy()
    expect(json.auth?.usernameChecking).toBeTruthy()
    expect(json.auth?.usernameAvailable).toBeTruthy()
    expect(json.auth?.usernameTaken).toBeTruthy()
    expect(json.auth?.usernameTooShort).toBeTruthy()
    expect(json.auth?.usernameTooLong).toBeTruthy()
    expect(json.auth?.usernameInvalidStart).toBeTruthy()
    expect(json.auth?.usernameInvalidChars).toBeTruthy()
    expect(json.auth?.usernameInvalidUnderscore).toBeTruthy()
    expect(json.auth?.usernameReserved).toBeTruthy()
    expect(json.auth?.passwordConfirm).toBeTruthy()
    expect(json.auth?.passwordMismatch).toBeTruthy()
    expect(json.auth?.passwordRulesTitle).toBeTruthy()
    expect(json.auth?.passwordRuleMinLength).toBeTruthy()
    expect(json.auth?.passwordRuleUppercase).toBeTruthy()
    expect(json.auth?.passwordRuleNumber).toBeTruthy()
    expect(json.auth?.passwordRuleSpecial).toBeTruthy()
    expect(json.auth?.passwordWeak).toBeTruthy()
    expect(json.auth?.turnstileRequired).toBeTruthy()
    expect(json.errors?.USERNAME_TAKEN).toBeTruthy()
  })

  it('no modo cadastro, o botão de continuar com Google e o divisor vêm antes do formulário', () => {
    const authForm = read('app/components/auth/AuthForm.vue')
    const template = authForm.slice(authForm.indexOf('<template>'), authForm.lastIndexOf('</template>'))
    const formPos = template.indexOf('<form data-cy="login-form"')
    const googlePos = template.indexOf('data-cy="google-auth-btn"')

    expect(googlePos).toBeGreaterThan(-1)
    expect(formPos).toBeGreaterThan(-1)
    expect(googlePos).toBeLessThan(formPos)
  })

  it('AuthForm e nuxt.config suportam Cloudflare Turnstile com CSP apropriada', () => {
    const authForm = read('app/components/auth/AuthForm.vue')
    const nuxtConfig = read('nuxt.config.ts')

    expect(authForm).toContain('turnstileSiteKey')
    expect(authForm).toContain('data-cy="register-turnstile"')
    expect(authForm).toContain('turnstile_token')
    expect(nuxtConfig).toContain('https://challenges.cloudflare.com')
    expect(nuxtConfig).toContain('frame-src https://challenges.cloudflare.com')
    expect(nuxtConfig).toContain('turnstileSiteKey')
  })

  it('pt-BR usa os labels exatos Nome, Sobrenome e Nome de usuário no Cinemaratona', () => {
    const json = JSON.parse(read('i18n/locales/pt-BR.json')) as { auth?: Record<string, string> }
    expect(json.auth?.firstName).toBe('Nome')
    expect(json.auth?.lastName).toBe('Sobrenome')
    expect(json.auth?.username).toBe('Nome de usuário no Cinemaratona')
  })

  it('no modo cadastro, o modal só fecha pelo botão "x" (bloqueia Esc e clique fora)', () => {
    const baseModal = read('app/components/ui/BaseModal.vue')
    const authModal = read('app/components/auth/AuthModal.vue')

    expect(baseModal).toContain('closeButtonOnly?: boolean')
    expect(baseModal).toContain('if (event.key === \'Escape\' && !props.closeButtonOnly) emit(\'close\')')
    expect(baseModal).toContain('@click.self="!closeButtonOnly && emit(\'close\')"')
    expect(authModal).toContain(':close-button-only="mode === \'register\'"')
  })
})
