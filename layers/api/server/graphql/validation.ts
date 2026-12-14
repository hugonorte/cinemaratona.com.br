import { z } from 'zod'
import { RATING_MAX, RATING_MIN } from '../db/schema.ts'
import { isUuid } from '../lib/ids.ts'
import { isValidUsername } from '../lib/username.ts'
import { badInput, MESSAGES } from './errors.ts'

/** Valida com zod e converte a primeira falha em BAD_USER_INPUT. */
export function parseInput<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value)
  if (!result.success) throw badInput(result.error.issues[0]?.message ?? 'Entrada inválida.')
  return result.data
}

/** ID de usuário/review: UUID. */
export const uuidSchema = z.string().refine(isUuid, 'ID inválido.')

/** ID do TMDB: inteiro positivo (o GraphQL entrega ID como string). */
export const tmdbIdSchema = z
  .union([z.string(), z.number()])
  .transform(v => String(v).trim())
  .refine(v => /^\d{1,15}$/.test(v) && Number(v) > 0, 'ID do filme inválido.')
  .transform(Number)

export const ratingSchema = z
  .number({ message: MESSAGES.invalidRating })
  .int(MESSAGES.invalidRating)
  .min(RATING_MIN, MESSAGES.invalidRating)
  .max(RATING_MAX, MESSAGES.invalidRating)

/** Username da URL do perfil (comparação sem diferenciar maiúsculas). */
export const usernameSchema = z
  .string()
  .transform(v => v.trim().toLowerCase())
  .refine(isValidUsername, MESSAGES.invalidUsername)

/** Paginação por deslocamento: `offset` ≥ 0 e `limit` de 1 a PAGE_MAX (padrão PAGE_DEFAULT). */
export const PAGE_DEFAULT = 5
export const PAGE_MAX = 50
export const pageSchema = z.object({
  offset: z.number().int().min(0, 'offset inválido.').nullish().transform(v => v ?? 0),
  limit: z.number().int().min(1, 'limit inválido.').max(PAGE_MAX, 'limit inválido.').nullish().transform(v => v ?? PAGE_DEFAULT),
})
export type Page = z.infer<typeof pageSchema>
