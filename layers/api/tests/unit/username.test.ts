import { describe, expect, it } from 'vitest'
import {
  isValidUsername,
  nextFreeUsername,
  normalizeUsername,
  registerNameIssue,
  registerUsernameIssue,
  RESERVED_USERNAMES,
  slugifyUsername,
  USERNAME_MAX,
} from '../../server/lib/username.ts'

describe('slugifyUsername', () => {
  it.each([
    ['João da Silva', 'joao-da-silva'],
    ['  Ana   Beatriz  ', 'ana-beatriz'],
    ['Peña_Nieto!!', 'pena-nieto'],
    ['ÇÃO 2026', 'cao-2026'],
    ['★★★', 'cinefilo'],
    ['', 'cinefilo'],
  ])('%s → %s', (name, expected) => {
    expect(slugifyUsername(name)).toBe(expected)
  })

  it('deixa espaço para o sufixo de desempate e nunca termina em hífen', () => {
    const slug = slugifyUsername('a'.repeat(22) + ' bbbbbbb')
    expect(slug.length).toBeLessThanOrEqual(USERNAME_MAX - 7)
    expect(slug.endsWith('-')).toBe(false)
    expect(isValidUsername(`${slug}-999999`)).toBe(true)
  })
})

describe('nextFreeUsername', () => {
  it('usa a base livre, senão o primeiro sufixo livre', () => {
    expect(nextFreeUsername('ana', new Set())).toBe('ana')
    expect(nextFreeUsername('ana', new Set(['ana', 'ana-2']))).toBe('ana-3')
  })
})

describe('isValidUsername', () => {
  it.each(['ana', 'ana-2', 'ana_2', 'a', '0193'])('%s é válido', v => expect(isValidUsername(v)).toBe(true))
  it.each(['Ana', '-ana', 'ana-', '_ana', 'ana_', 'com espaço', 'a'.repeat(31), ''])('%s é inválido', v => expect(isValidUsername(v)).toBe(false))
})

describe('normalizeUsername', () => {
  it('remove espaços das pontas e converte para minúsculas', () => {
    expect(normalizeUsername('  Hugo_Norte99  ')).toBe('hugo_norte99')
  })
})

describe('registerUsernameIssue (regras de escolha de username no cadastro)', () => {
  it.each([
    ['', 'usernameTooShort'],
    ['ab', 'usernameTooShort'],
    ['  ab  ', 'usernameTooShort'],
    ['a'.repeat(31), 'usernameTooLong'],
    ['123abc', 'usernameInvalidStart'],
    ['123456', 'usernameInvalidStart'],
    ['_hugo', 'usernameInvalidStart'],
    ['joão_silva', 'usernameInvalidChars'],
    ['hugo-norte', 'usernameInvalidChars'],
    ['hugo norte', 'usernameInvalidChars'],
    ['hugo.norte', 'usernameInvalidChars'],
    ['hugo_', 'usernameInvalidUnderscore'],
    ['hugo__norte', 'usernameInvalidUnderscore'],
    ['admin', 'usernameReserved'],
    ['ADMIN', 'usernameReserved'],
    ['cinemaratona', 'usernameReserved'],
    ['suporte', 'usernameReserved'],
    ['ana', null],
    ['cine_maratona', null],
    ['Hugo_Norte99', null],
    ['a'.repeat(30), null],
  ])('%j → %s', (username, expected) => {
    expect(registerUsernameIssue(username)).toBe(expected)
  })

  it('lista de usernames reservados contém rotas e termos críticos', () => {
    expect(RESERVED_USERNAMES.has('admin')).toBe(true)
    expect(RESERVED_USERNAMES.has('login')).toBe(true)
    expect(RESERVED_USERNAMES.has('api')).toBe(true)
    expect(RESERVED_USERNAMES.has('cinemaratona')).toBe(true)
  })
})

describe('registerNameIssue (cadastro: mínimo de 3)', () => {
  it.each([
    ['', 'nameTooShort'],
    ['Al', 'nameTooShort'],
    ['  Al   ', 'nameTooShort'],
    ['Ana', null],
    ['A B', null],
    ['Zé Lu', null],
    ['李小明', null],
  ])('%j → %s', (name, expected) => {
    expect(registerNameIssue(name)).toBe(expected)
  })
})
