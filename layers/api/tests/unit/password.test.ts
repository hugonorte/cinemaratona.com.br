import { describe, expect, it } from 'vitest'
import {
  PasswordPolicyError,
  assertPasswordPolicy,
  evaluatePasswordRules,
  hashPassword,
  needsRehash,
  verifyPassword,
} from '../../server/lib/password.ts'

// Hash bcrypt gerado pelo PHP (password_hash('secret123', PASSWORD_BCRYPT, ['cost' => 4])),
// com o prefixo $2y$ usado pelo Laravel. Senha fictícia de teste.
const PHP_HASH = '$2y$04$VqfHbadNcKAUdJ8XSowCjOkDiX.mcbkWXAw1RbhixDlj/34Yz.3Xq'

describe('política de senha', () => {
  it('evaluatePasswordRules avalia individualmente os 4 critérios de senha forte', () => {
    expect(evaluatePasswordRules('abc')).toEqual({
      minLength: false,
      hasUppercase: false,
      hasNumber: false,
      hasSpecial: false,
    })
    expect(evaluatePasswordRules('Abcdefg1!')).toEqual({
      minLength: true,
      hasUppercase: true,
      hasNumber: true,
      hasSpecial: true,
    })
    expect(evaluatePasswordRules('Ábcdefg1#')).toEqual({
      minLength: true,
      hasUppercase: true,
      hasNumber: true,
      hasSpecial: true,
    })
    expect(evaluatePasswordRules('Abcdefg 1')).toEqual({
      minLength: true,
      hasUppercase: true,
      hasNumber: true,
      hasSpecial: false,
    })
  })

  it('rejeita menos de 8 caracteres', () => {
    expect(() => assertPasswordPolicy('Ab1!567')).toThrow(PasswordPolicyError)
  })
  it('rejeita senha sem letra maiúscula', () => {
    expect(() => assertPasswordPolicy('senha-segura-123')).toThrow(PasswordPolicyError)
  })
  it('rejeita senha sem número', () => {
    expect(() => assertPasswordPolicy('Senha-Segura!')).toThrow(PasswordPolicyError)
  })
  it('rejeita senha sem caractere especial', () => {
    expect(() => assertPasswordPolicy('SenhaSegura123')).toThrow(PasswordPolicyError)
  })
  it('rejeita mais de 72 bytes em UTF-8', () => {
    expect(() => assertPasswordPolicy(`A1!${'a'.repeat(70)}`)).toThrow(PasswordPolicyError)
    // 35 "é" (70 bytes) + "A1!" (3 bytes) = 73 bytes
    expect(() => assertPasswordPolicy(`A1!${'é'.repeat(35)}`)).toThrow(PasswordPolicyError)
  })
  it('aceita senha forte com 8 caracteres e exatamente 72 bytes', () => {
    expect(() => assertPasswordPolicy('Senha1!a')).not.toThrow()
    expect(() => assertPasswordPolicy(`A1!${'a'.repeat(69)}`)).not.toThrow()
  })
})

describe('hash e verificação', () => {
  it('gera hash bcrypt com o custo pedido e verifica', async () => {
    const hash = await hashPassword('senha-de-teste', 4)
    expect(hash).toMatch(/^\$2[ab]\$04\$/)
    expect(await verifyPassword('senha-de-teste', hash)).toBe(true)
    expect(await verifyPassword('outra-senha', hash)).toBe(false)
  })

  it('aceita hash $2y$ gerado pelo PHP/Laravel', async () => {
    const hash = await hashPassword('secret123', 4)
    const laravelStyle = hash.replace(/^\$2[ab]\$/, '$2y$')
    expect(await verifyPassword('secret123', laravelStyle)).toBe(true)
    expect(await verifyPassword('errada123', laravelStyle)).toBe(false)
    // Hash real gerado pelo PHP.
    expect(await verifyPassword('secret123', PHP_HASH)).toBe(true)
    expect(await verifyPassword('errada123', PHP_HASH)).toBe(false)
  })

  it('hash inválido nunca autentica', async () => {
    expect(await verifyPassword('qualquer1', 'nao-e-hash')).toBe(false)
  })

  it('needsRehash quando o custo difere do configurado', async () => {
    const hash = await hashPassword('senha-de-teste', 4)
    expect(needsRehash(hash, 4)).toBe(false)
    expect(needsRehash(hash, 5)).toBe(true)
    expect(needsRehash(hash.replace(/^\$2[ab]\$/, '$2y$'), 4)).toBe(false)
  })
})
