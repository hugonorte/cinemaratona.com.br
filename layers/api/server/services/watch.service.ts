/**
 * Listas do usuário: assistidos (`user_watched_movies`), "quero assistir" (`movies_to_be_watched`)
 * e favoritos (`user_favorite_movies`).
 */
import { and, count, desc, eq } from 'drizzle-orm'
import { getDb } from '../db/client.ts'
import { movies, moviesToBeWatched, movieTranslations, userFavoriteMovies, userWatchedMovies } from '../db/schema.ts'
import type { ActivityType } from '../db/schema.ts'
import type { Page } from '../graphql/validation.ts'
import { toPage } from '../lib/pagination.ts'
import type { PageResult } from '../lib/pagination.ts'
import { recordActivity } from './activity.service.ts'
import { MESSAGES, notFound } from '../graphql/errors.ts'
import { getEnv } from '../lib/env.ts'
import type { Locale } from '../lib/locale.ts'
import { movieColumns, requireMovie, toMovieView, translationColumns } from './movie.service.ts'
import type { MovieView } from './movie.service.ts'
import { findUserById } from './user.service.ts'
import { visibilityCondition } from './visibility.service.ts'

export type UserList = 'watched' | 'toWatch' | 'favorites'

const TABLES = {
  watched: userWatchedMovies,
  toWatch: moviesToBeWatched,
  favorites: userFavoriteMovies,
} as const

const ACTIVITY: Record<UserList, ActivityType> = {
  watched: 'watched',
  toWatch: 'to_watch',
  favorites: 'favorite',
}

/**
 * Marca um filme (idempotente). Garante o filme no MySQL antes (seção 8.8): só chama o TMDB
 * se o filme faltar. Só a primeira marcação entra no histórico.
 */
export async function markMovie(
  list: UserList,
  userId: string,
  tmdbId: number,
  ctx: { locale: Locale, ip: string },
): Promise<{ movieId: number, userId: string }> {
  await requireMovie(tmdbId, ctx.locale, { ip: ctx.ip })
  const now = new Date()
  const [result] = await getDb()
    .insert(TABLES[list])
    .ignore()
    .values({ userId, movieId: tmdbId, visibility: 'public', createdAt: now, updatedAt: now })
  if (result.affectedRows > 0) await recordActivity({ userId, type: ACTIVITY[list], movieId: tmdbId })
  return { movieId: tmdbId, userId }
}

/** Tira um filme da lista (idempotente). O histórico não muda. */
export async function unmarkMovie(list: UserList, userId: string, tmdbId: number): Promise<{ movieId: number, userId: string }> {
  const table = TABLES[list]
  await getDb().delete(table).where(and(eq(table.userId, userId), eq(table.movieId, tmdbId)))
  return { movieId: tmdbId, userId }
}

/** Leitura pura: true se a linha existe e é visível para quem pergunta. Nunca grava. */
export async function isInList(list: UserList, ownerId: string, tmdbId: number, viewerId: string | null): Promise<boolean> {
  const table = TABLES[list]
  const [row] = await getDb()
    .select({ movieId: table.movieId })
    .from(table)
    .where(and(
      eq(table.userId, ownerId),
      eq(table.movieId, tmdbId),
      await visibilityCondition(table.visibility, ownerId, viewerId),
    ))
    .limit(1)
  return Boolean(row)
}

/**
 * Lista com `total` completo e no máximo LIST_MAX_ITEMS filmes, por `created_at` decrescente.
 * Os filmes vêm de um JOIN com `movies` e `movie_translations` no idioma pedido: sem TMDB.
 */
export async function listMovies(
  list: UserList,
  ownerId: string,
  viewerId: string | null,
  locale: Locale,
): Promise<{ total: number, movies: MovieView[] }> {
  if (!(await findUserById(ownerId))) throw notFound(MESSAGES.userNotFound)
  const table = TABLES[list]
  const where = and(eq(table.userId, ownerId), await visibilityCondition(table.visibility, ownerId, viewerId))

  const [[totals], items] = await Promise.all([
    getDb().select({ n: count() }).from(table).where(where),
    getDb()
      .select({ m: movieColumns, t: translationColumns })
      .from(table)
      .innerJoin(movies, eq(movies.tmdbId, table.movieId))
      .innerJoin(movieTranslations, and(eq(movieTranslations.tmdbId, table.movieId), eq(movieTranslations.locale, locale)))
      .where(where)
      .orderBy(desc(table.createdAt), desc(table.movieId))
      .limit(getEnv().LIST_MAX_ITEMS),
  ])
  return {
    total: Number(totals?.n ?? 0),
    movies: items.map(row => toMovieView(row.m, row.t)),
  }
}

/** Página da lista (mais recente primeiro) com o total visível para quem pergunta. */
export async function listMoviesPage(
  list: UserList,
  ownerId: string,
  viewerId: string | null,
  locale: Locale,
  page: Page,
): Promise<PageResult<MovieView> & { total: number }> {
  if (!(await findUserById(ownerId))) throw notFound(MESSAGES.userNotFound)
  const table = TABLES[list]
  const where = and(eq(table.userId, ownerId), await visibilityCondition(table.visibility, ownerId, viewerId))

  const [[totals], rows] = await Promise.all([
    getDb().select({ n: count() }).from(table).where(where),
    getDb()
      .select({ m: movieColumns, t: translationColumns })
      .from(table)
      .innerJoin(movies, eq(movies.tmdbId, table.movieId))
      .innerJoin(movieTranslations, and(eq(movieTranslations.tmdbId, table.movieId), eq(movieTranslations.locale, locale)))
      .where(where)
      .orderBy(desc(table.createdAt), desc(table.movieId))
      .limit(page.limit + 1)
      .offset(page.offset),
  ])
  const views = rows.map(row => toMovieView(row.m, row.t))
  return { total: Number(totals?.n ?? 0), ...toPage(views, page.limit) }
}
