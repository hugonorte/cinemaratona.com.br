/**
 * Username: identificador público do perfil (/perfil/{username}). Minúsculas ASCII, dígitos e
 * hífen, sem hífen nas pontas, até USERNAME_MAX caracteres. Gerado a partir do nome no cadastro.
 */
export const USERNAME_MAX = 30
/** Espaço reservado para o sufixo de desempate ("-" + até 6 caracteres). */
const BASE_MAX = USERNAME_MAX - 7
export const USERNAME_FALLBACK = 'cinefilo'

export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/

export function isValidUsername(value: string): boolean {
  return USERNAME_RE.test(value)
}

/** "João da Silva" → "joao-da-silva". Nunca vazio. */
export function slugifyUsername(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, BASE_MAX)
    .replace(/^-+|-+$/g, '')
  return slug || USERNAME_FALLBACK
}

/** Primeiro candidato livre: base, base-2, base-3... (`taken` são os usernames já usados). */
export function nextFreeUsername(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`
    if (!taken.has(candidate)) return candidate
  }
}
