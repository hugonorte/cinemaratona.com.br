import { and, asc, count, eq, inArray, like, ne, or, sql } from 'drizzle-orm'
import { getDb, mysqlErrorCode } from '../db/client.ts'
import { users } from '../db/schema.ts'
import type { UserRow } from '../db/schema.ts'
import { conflict, MESSAGES } from '../graphql/errors.ts'
import { getEnv } from '../lib/env.ts'
import { uuidv7 } from '../lib/ids.ts'
import type { Locale } from '../lib/locale.ts'
import { hashPassword } from '../lib/password.ts'
import { toPage } from '../lib/pagination.ts'
import type { PageResult } from '../lib/pagination.ts'
import { nextFreeUsername, slugifyUsername } from '../lib/username.ts'

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export interface CreateUserInput {
  name: string
  email: string
  password: string
  locale: Locale
}

/** Usernames já usados que começam com `base` (base e base-N). */
async function takenUsernames(base: string): Promise<Set<string>> {
  const rows = await getDb()
    .select({ username: users.username })
    .from(users)
    .where(or(eq(users.username, base), like(users.username, `${base}-%`)))
  return new Set(rows.map(r => r.username.toLowerCase()))
}

const isUsernameConflict = (error: unknown) =>
  mysqlErrorCode(error) === 'ER_DUP_ENTRY' && String((error as Error).message).includes('users_username_unique')

/**
 * Cria o usuário (dados já validados pelo resolver). E-mail repetido → CONFLICT.
 * O username sai do nome ("Ana Souza" → ana-souza, ana-souza-2...); numa corrida pelo mesmo
 * username, tenta de novo com o próximo livre.
 */
export async function createUser(input: CreateUserInput): Promise<UserRow> {
  const now = new Date()
  const name = input.name.trim()
  const base = slugifyUsername(name)
  const passwordHash = await hashPassword(input.password, getEnv().BCRYPT_COST)
  for (let attempt = 0; ; attempt++) {
    const row: UserRow = {
      id: uuidv7(),
      name,
      username: nextFreeUsername(base, await takenUsernames(base)),
      email: normalizeEmail(input.email),
      emailVerifiedAt: null,
      passwordHash,
      locale: input.locale,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await getDb().insert(users).values(row)
      return row
    }
    catch (error) {
      if (isUsernameConflict(error) && attempt < 5) continue
      if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') throw conflict(MESSAGES.emailTaken)
      throw error
    }
  }
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const [row] = await getDb().select().from(users).where(eq(users.username, username)).limit(1)
  return row ?? null
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const [row] = await getDb().select().from(users).where(eq(users.id, id)).limit(1)
  return row ?? null
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const [row] = await getDb().select().from(users).where(eq(users.email, normalizeEmail(email))).limit(1)
  return row ?? null
}

/** Busca em lote (DataLoader). */
export async function findUsersByIds(ids: readonly string[]): Promise<UserRow[]> {
  if (ids.length === 0) return []
  return getDb().select().from(users).where(inArray(users.id, [...ids]))
}

export async function updateUserLocale(id: string, locale: Locale): Promise<UserRow | null> {
  await getDb().update(users).set({ locale, updatedAt: new Date() }).where(eq(users.id, id))
  return findUserById(id)
}

export async function updatePasswordHash(id: string, passwordHash: string): Promise<void> {
  await getDb().update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, id))
}

/** Escapa os curingas do LIKE (% e _) e a própria barra. */
function likeEscape(value: string): string {
  return value.replace(/[\\%_]/g, c => `\\${c}`)
}

/**
 * Busca usuários por nome ou username (contém o termo; a collation ignora maiúsculas e acentos),
 * sem o próprio usuário. Ordem: username exato, username que começa com o termo, depois nome.
 */
export async function searchUsers(
  term: string,
  viewerId: string,
  page: { offset: number, limit: number },
): Promise<PageResult<UserRow> & { total: number }> {
  const pattern = `%${likeEscape(term)}%`
  const handle = term.replace(/^@/, '').toLowerCase()
  const where = and(
    ne(users.id, viewerId),
    or(like(users.name, pattern), like(users.username, `%${likeEscape(handle)}%`)),
  )
  const [totals] = await getDb().select({ n: count() }).from(users).where(where)
  const rows = await getDb()
    .select()
    .from(users)
    .where(where)
    .orderBy(
      sql`case when ${users.username} = ${handle} then 0 when ${users.username} like ${`${likeEscape(handle)}%`} then 1 else 2 end`,
      asc(users.name),
      asc(users.id),
    )
    .limit(page.limit + 1)
    .offset(page.offset)
  return { total: Number(totals?.n ?? 0), ...toPage(rows, page.limit) }
}
