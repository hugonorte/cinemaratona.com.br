import bcrypt from 'bcryptjs'

export const PASSWORD_MIN_CHARS = 8
/** Limite do bcrypt: bytes além de 72 são ignorados, então rejeitamos. */
export const PASSWORD_MAX_BYTES = 72

export class PasswordPolicyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PasswordPolicyError'
  }
}

export interface PasswordRulesStatus {
  minLength: boolean
  hasUppercase: boolean
  hasNumber: boolean
  hasSpecial: boolean
}

export function evaluatePasswordRules(password: string): PasswordRulesStatus {
  return {
    minLength: [...password].length >= PASSWORD_MIN_CHARS,
    hasUppercase: /\p{Lu}/u.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^\p{L}\p{N}\s]/u.test(password),
  }
}

export function assertPasswordPolicy(password: string): void {
  const rules = evaluatePasswordRules(password)
  if (!rules.minLength) {
    throw new PasswordPolicyError(`A senha deve ter pelo menos ${PASSWORD_MIN_CHARS} caracteres.`)
  }
  if (!rules.hasUppercase) {
    throw new PasswordPolicyError('A senha deve ter pelo menos uma letra maiúscula.')
  }
  if (!rules.hasNumber) {
    throw new PasswordPolicyError('A senha deve ter pelo menos um número.')
  }
  if (!rules.hasSpecial) {
    throw new PasswordPolicyError('A senha deve ter pelo menos um caractere especial.')
  }
  if (new TextEncoder().encode(password).byteLength > PASSWORD_MAX_BYTES) {
    throw new PasswordPolicyError(`A senha deve ter no máximo ${PASSWORD_MAX_BYTES} bytes.`)
  }
}

/** `$2y$` (PHP/Laravel) usa o mesmo algoritmo de `$2b$`. */
function normalizeHash(hash: string): string {
  return hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash
}

export function hashPassword(password: string, cost: number): Promise<string> {
  return bcrypt.hash(password, cost)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, normalizeHash(hash))
  }
  catch {
    return false
  }
}

export function needsRehash(hash: string, cost: number): boolean {
  try {
    return bcrypt.getRounds(normalizeHash(hash)) !== cost
  }
  catch {
    return true
  }
}
