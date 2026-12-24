/**
 * Username: identificador público do perfil (/perfil/{username}).
 * - Perfis existentes/OAuth aceitam [a-z0-9_-] sem separador nas pontas, até USERNAME_MAX caracteres.
 * - Escolha manual no cadastro exige 3..30 caracteres, começando com letra, apenas [a-z0-9_],
 *   sem "_" no fim, sem "__" consecutivo e fora da lista de nomes reservados.
 */
export const USERNAME_MAX = 30
/** Espaço reservado para o sufixo de desempate ("-" + até 6 caracteres). */
const BASE_MAX = USERNAME_MAX - 7
export const USERNAME_FALLBACK = 'cinefilo'

export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9_-]{0,28}[a-z0-9])?$/
export const CHOSEN_USERNAME_RE = /^[a-z](?:[a-z0-9]|_(?=[a-z0-9])){2,29}$/

export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'sys',
  'api',
  'graphql',
  'auth',
  'oauth',
  'login',
  'logout',
  'register',
  'cadastro',
  'perfil',
  'profile',
  'me',
  'settings',
  'config',
  'search',
  'busca',
  'sobre',
  'about',
  'contato',
  'contact',
  'termos',
  'terms',
  'privacidade',
  'privacy',
  'www',
  'mail',
  'email',
  'suporte',
  'support',
  'ajuda',
  'help',
  'mod',
  'moderador',
  'moderator',
  'staff',
  'oficial',
  'official',
  'cinemaratona',
  'filmes',
  'movies',
  'movie',
  'dica_rapida',
  'up',
])

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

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

/** Mínimo de caracteres do nome (sem espaços nas pontas) e do username no cadastro. */
export const NAME_MIN = 3
export const USERNAME_MIN = 3

export type RegisterNameIssue = 'nameTooShort'
export type RegisterUsernameIssue =
  | 'usernameTooShort'
  | 'usernameTooLong'
  | 'usernameInvalidStart'
  | 'usernameInvalidChars'
  | 'usernameInvalidUnderscore'
  | 'usernameReserved'

/** Regra do cadastro para o nome de exibição: ao menos NAME_MIN caracteres. */
export function registerNameIssue(name: string): RegisterNameIssue | null {
  const trimmed = name.trim()
  if ([...trimmed].length < NAME_MIN) return 'nameTooShort'
  return null
}

/**
 * Valida o username escolhido pelo usuário no cadastro (usada pelo resolver e pelo formulário).
 * Retorna o código da primeira regra violada ou `null` se válido.
 */
export function registerUsernameIssue(username: string): RegisterUsernameIssue | null {
  const normalized = normalizeUsername(username)
  const len = [...normalized].length
  if (len < USERNAME_MIN) return 'usernameTooShort'
  if (len > USERNAME_MAX) return 'usernameTooLong'
  if (!/^[a-z]/.test(normalized)) return 'usernameInvalidStart'
  if (/[^a-z0-9_]/.test(normalized)) return 'usernameInvalidChars'
  if (normalized.endsWith('_') || normalized.includes('__')) return 'usernameInvalidUnderscore'
  if (!CHOSEN_USERNAME_RE.test(normalized)) return 'usernameInvalidChars'
  if (RESERVED_USERNAMES.has(normalized)) return 'usernameReserved'
  return null
}

/** Primeiro candidato livre: base, base-2, base-3... (`taken` são os usernames já usados). */
export function nextFreeUsername(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`
    if (!taken.has(candidate)) return candidate
  }
}
