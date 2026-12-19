/**
 * Histórico de interações do usuário (feed do perfil): uma linha por ação, gravada no momento
 * da ação. Lido do mais recente para o mais antigo, em páginas, respeitando a visibilidade.
 */
import { and, desc, eq, gte, isNull } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { userActivities } from '../db/schema.ts'
import type { ActivityRow, ActivityType, Visibility } from '../db/schema.ts'
import type { Page } from '../graphql/validation.ts'
import { uuidv7 } from '../lib/ids.ts'
import { toPage } from '../lib/pagination.ts'
import type { PageResult } from '../lib/pagination.ts'
import { visibilityCondition } from './visibility.service.ts'

export interface NewActivity {
  userId: string
  type: ActivityType
  movieId?: number | null
  targetUserId?: string | null
  rating?: number | null
  visibility?: Visibility
}

/** Janela curta para evitar duplicação por alternância repetida (ex.: seguir/deixar de seguir). */
export const ACTIVITY_DEDUPE_WINDOW_MS = 60_000

export async function recordActivity(input: NewActivity): Promise<void> {
  const now = new Date()
  const cutoff = new Date(now.getTime() - ACTIVITY_DEDUPE_WINDOW_MS)
  const movieId = input.movieId ?? null
  const targetUserId = input.targetUserId ?? null

  const [recent] = await getDb()
    .select({ id: userActivities.id })
    .from(userActivities)
    .where(and(
      eq(userActivities.userId, input.userId),
      eq(userActivities.type, input.type),
      movieId === null ? isNull(userActivities.movieId) : eq(userActivities.movieId, movieId),
      targetUserId === null ? isNull(userActivities.targetUserId) : eq(userActivities.targetUserId, targetUserId),
      gte(userActivities.createdAt, cutoff),
    ))
    .limit(1)
  if (recent) return

  await getDb().insert(userActivities).values({
    id: uuidv7(),
    userId: input.userId,
    type: input.type,
    movieId,
    targetUserId,
    rating: input.rating ?? null,
    visibility: input.visibility ?? 'public',
    createdAt: now,
  })
}

/** Página do histórico visível para quem pergunta, do mais recente para o mais antigo. */
export async function listActivities(ownerId: string, viewerId: string | null, page: Page): Promise<PageResult<ActivityRow>> {
  const rows = await getDb()
    .select()
    .from(userActivities)
    .where(and(
      eq(userActivities.userId, ownerId),
      await visibilityCondition(userActivities.visibility, ownerId, viewerId),
    ))
    .orderBy(desc(userActivities.createdAt), desc(userActivities.id))
    .limit(page.limit + 1)
    .offset(page.offset)
  return toPage(rows, page.limit)
}
