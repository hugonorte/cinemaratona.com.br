import { describe, expect, it } from 'vitest'
import { isValidUsername, nextFreeUsername, registerNameIssue, slugifyUsername, USERNAME_MAX } from '../../server/lib/username.ts'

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
  it.each(['ana', 'ana-2', 'a', '0193'])('%s é válido', v => expect(isValidUsername(v)).toBe(true))
  it.each(['Ana', '-ana', 'ana-', 'com espaço', 'a'.repeat(31), ''])('%s é inválido', v => expect(isValidUsername(v)).toBe(false))
})

describe('registerNameIssue (cadastro: mínimo de 3)', () => {
  it.each([
    ['', 'nameTooShort'],
    ['Al', 'nameTooShort'],
    ['  Al   ', 'nameTooShort'],
    ['Zé!', 'usernameTooShort'],
    ['Ab.', 'usernameTooShort'],
    ['A.B', null],
    ['Ana', null],
    ['A B', null],
    ['Zé Lu', null],
    ['李小明', null],
  ])('%j → %s', (name, expected) => {
    expect(registerNameIssue(name)).toBe(expected)
  })
})
