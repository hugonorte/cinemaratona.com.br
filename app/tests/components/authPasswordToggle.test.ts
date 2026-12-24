import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('toggle de visibilidade de senha no formulário de login', () => {
  it('define ícone eye-off em app/types/icon.ts e app/components/ui/BaseIcon.vue', () => {
    const iconTypes = read('app/types/icon.ts')
    const baseIcon = read('app/components/ui/BaseIcon.vue')

    expect(iconTypes).toContain('\'eye-off\'')
    expect(baseIcon).toContain('name === \'eye-off\'')
  })

  it('FormField suporta slot suffix com classe modificadora no input', () => {
    const formField = read('app/components/ui/FormField.vue')

    expect(formField).toContain('name="suffix"')
    expect(formField).toContain('form-field__input--with-suffix')
  })

  it('AuthForm alterna tipo do input, ícone eye/eye-off, acessibilidade e reset do estado', () => {
    const authForm = read('app/components/auth/AuthForm.vue')

    expect(authForm).toContain('const showPassword = ref(false)')
    expect(authForm).toContain(':type="showPassword ? \'text\' : \'password\'"')
    expect(authForm).toContain(':name="showPassword ? \'eye-off\' : \'eye\'"')
    expect(authForm).toContain('data-cy="login-password-toggle"')
    expect(authForm).toContain(':aria-pressed="showPassword"')
    expect(authForm).toContain('auth.showPassword')
    expect(authForm).toContain('auth.hidePassword')
    expect(authForm).toContain('showPassword.value = false')
  })

  it('no hover o ícone fica mais escuro que a cor natural ($text-secondary → $text-muted)', () => {
    const authForm = read('app/components/auth/AuthForm.vue')
    const toggleBlock = authForm.slice(authForm.indexOf('&__password-toggle {'))

    expect(toggleBlock).toContain('color: $text-secondary;')
    expect(toggleBlock).toMatch(/&:hover\s*\{\s*color:\s*\$text-muted;\s*\}/)
  })

  it.each(['pt-BR', 'en-US', 'es-ES'])('locale %s contém auth.showPassword e auth.hidePassword', (locale) => {
    const json = JSON.parse(read(`i18n/locales/${locale}.json`)) as { auth?: Record<string, string> }
    expect(json.auth?.showPassword).toBeTruthy()
    expect(json.auth?.hidePassword).toBeTruthy()
  })
})
