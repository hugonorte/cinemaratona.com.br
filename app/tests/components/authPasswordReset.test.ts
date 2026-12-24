import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('esqueci minha senha e redefinição de senha na UI', () => {
  it('AuthForm possui link Esqueci minha senha no login e fluxo de solicitação com retorno', () => {
    const authForm = read('app/components/auth/AuthForm.vue')

    expect(authForm).toContain('data-cy="forgot-password-link"')
    expect(authForm).toContain('data-cy="forgot-email"')
    expect(authForm).toContain('data-cy="forgot-submit"')
    expect(authForm).toContain('data-cy="forgot-success"')
    expect(authForm).toContain('data-cy="forgot-back"')
    expect(authForm).toContain('requestPasswordReset')
  })

  it('página /redefinir-senha possui nova senha, confirmação, toggles de olho, regras e limpeza da URL', () => {
    const page = read('app/pages/redefinir-senha.vue')

    expect(page).toContain('data-cy="reset-password"')
    expect(page).toContain('data-cy="reset-password-toggle"')
    expect(page).toContain('data-cy="reset-password-confirm"')
    expect(page).toContain('data-cy="reset-password-confirm-toggle"')
    expect(page).toContain('data-cy="password-rules"')
    expect(page).toContain('data-cy="reset-submit"')
    expect(page).toContain('data-cy="reset-success"')
    expect(page).toContain('evaluatePasswordRules')
    expect(page).toContain('replaceState')
  })

  it.each(['pt-BR', 'en-US', 'es-ES'])('locale %s contém as chaves de esqueci minha senha e redefinição', (locale) => {
    const json = JSON.parse(read(`i18n/locales/${locale}.json`)) as { auth?: Record<string, string> }

    expect(json.auth?.forgotPassword).toBeTruthy()
    expect(json.auth?.forgotTitle).toBeTruthy()
    expect(json.auth?.forgotSubtitle).toBeTruthy()
    expect(json.auth?.forgotSubmit).toBeTruthy()
    expect(json.auth?.forgotSent).toBeTruthy()
    expect(json.auth?.backToLogin).toBeTruthy()
    expect(json.auth?.resetTitle).toBeTruthy()
    expect(json.auth?.resetSubtitle).toBeTruthy()
    expect(json.auth?.newPassword).toBeTruthy()
    expect(json.auth?.confirmNewPassword).toBeTruthy()
    expect(json.auth?.resetSubmit).toBeTruthy()
    expect(json.auth?.resetSuccess).toBeTruthy()
    expect(json.auth?.resetInvalidLink).toBeTruthy()
    expect(json.auth?.goToLogin).toBeTruthy()
  })
})
