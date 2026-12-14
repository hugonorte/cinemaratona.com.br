/**
 * Visibilidade dos registros (seção 9.3):
 * - public: qualquer pessoa, inclusive anônimos;
 * - friends: o dono e quem se segue mutuamente com ele (seguir sozinho não basta);
 * - private: somente o dono.
 * O filtro é aplicado no SQL (`visibility IN (...)`), nunca em memória.
 */
import { inArray } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import type { MySqlColumn } from 'drizzle-orm/mysql-core'
import type { Visibility } from '../db/schema.ts'
import { areFriends } from './friendship.service.ts'

export async function allowedVisibilities(ownerId: string, viewerId: string | null | undefined): Promise<Visibility[]> {
  if (viewerId && viewerId === ownerId) return ['public', 'friends', 'private']
  if (viewerId && await areFriends(ownerId, viewerId)) return ['public', 'friends']
  return ['public']
}

export async function visibilityCondition(
  column: MySqlColumn,
  ownerId: string,
  viewerId: string | null | undefined,
): Promise<SQL> {
  return inArray(column, await allowedVisibilities(ownerId, viewerId))
}
