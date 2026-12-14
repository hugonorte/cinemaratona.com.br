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

export function assertPasswordPolicy(password: string): void {
  if ([...password].length < PASSWORD_MIN_CHARS) {
    throw new PasswordPolicyError(`A senha deve ter pelo menos ${PASSWORD_MIN_CHARS} caracteres.`)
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
