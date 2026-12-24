/**
 * Schema do banco (seção 5.2), portável entre MySQL, MariaDB e TiDB (seção 5.1):
 * - IDs UUIDv7 em CHAR(36) ascii_bin, gerados na aplicação (sem AUTO_INCREMENT).
 * - Textos com collation explícita utf8mb4_unicode_ci (nada de utf8mb4_0900_ai_ci).
 * - Sem ENUM, triggers, views, FULLTEXT ou funções JSON; JSON só como texto.
 * - Timestamps DATETIME(3) em UTC, preenchidos pela aplicação.
 */
import {
  bigint,
  boolean,
  customType,
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlTable,
  primaryKey,
  smallint,
  tinyint,
  uniqueIndex,
} from 'drizzle-orm/mysql-core'

const UTF8 = 'CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'

/** UUIDv7 em CHAR(36) ASCII binário. */
const uuid = customType<{ data: string, driverData: string }>({
  dataType: () => 'char(36) CHARACTER SET ascii COLLATE ascii_bin',
})

/** VARCHAR com collation explícita. */
const varchar = customType<{ data: string, driverData: string, config: { length: number } }>({
  dataType: config => `varchar(${config?.length ?? 255}) ${UTF8}`,
})

const text = customType<{ data: string, driverData: string }>({
  dataType: () => `text ${UTF8}`,
})

const mediumtext = customType<{ data: string, driverData: string }>({
  dataType: () => `mediumtext ${UTF8}`,
})

const timestamp = (name: string) => datetime(name, { mode: 'date', fsp: 3 })
const timestamps = {
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
}

const tmdbId = (name: string) => bigint(name, { mode: 'number', unsigned: true })

// ─── Usuários ────────────────────────────────────────────────────────────────

export const users = mysqlTable('users', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  /** Identificador público e único da URL do perfil (/perfil/{username}): [a-z0-9-], até 30. */
  username: varchar('username', { length: 30 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  emailVerifiedAt: timestamp('email_verified_at'),
  /** NULL em contas criadas exclusivamente via OAuth (ex.: Google). */
  passwordHash: varchar('password_hash', { length: 255 }),
  locale: varchar('locale', { length: 10 }).notNull().default('pt-BR'),
  ...timestamps,
}, t => [
  uniqueIndex('users_email_unique').on(t.email),
  uniqueIndex('users_username_unique').on(t.username),
])

export const userOauthAccounts = mysqlTable('user_oauth_accounts', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 32 }).notNull(),
  /** Identificador estável do usuário no provedor (ex.: claim `sub` do Google). */
  providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
  ...timestamps,
}, t => [
  uniqueIndex('user_oauth_accounts_provider_account_unique').on(t.provider, t.providerAccountId),
  index('user_oauth_accounts_user_id_idx').on(t.userId),
])

// ─── Catálogo de filmes (regra de negócio central, seção 0.9) ────────────────

export const movies = mysqlTable('movies', {
  tmdbId: tmdbId('tmdb_id').primaryKey(),
  originalTitle: varchar('original_title', { length: 500 }).notNull(),
  originalLanguage: varchar('original_language', { length: 16 }),
  releaseDate: date('release_date', { mode: 'string' }),
  runtime: smallint('runtime', { unsigned: true }),
  voteAverage: decimal('vote_average', { precision: 5, scale: 3, mode: 'number' }),
  voteCount: int('vote_count', { unsigned: true }),
  originCountryJson: text('origin_country_json').notNull(),
  defaultPosterPath: varchar('default_poster_path', { length: 255 }),
  backdropPath: varchar('backdrop_path', { length: 255 }),
  tmdbPayload: mediumtext('tmdb_payload').notNull(),
  /**
   * Créditos compactos (JSON em texto): { directors: [{ id, name }], cast: [{ id, name, character,
   * profile_path }] }. NULL = ainda não buscados (filmes gravados antes desta coluna).
   */
  creditsJson: mediumtext('credits_json'),
  /**
   * Onde assistir no Brasil (JSON em texto): { link, flatrate: [{ id, name, logo_path, priority }] }.
   * NULL = nunca buscado. Renovado depois de TMDB_PROVIDERS_TTL_SECONDS (o catálogo muda).
   */
  providersBrJson: mediumtext('providers_br_json'),
  providersBrFetchedAt: timestamp('providers_br_fetched_at'),
  fetchedAt: timestamp('fetched_at').notNull(),
  ...timestamps,
})

export const movieTranslations = mysqlTable('movie_translations', {
  tmdbId: tmdbId('tmdb_id').notNull().references(() => movies.tmdbId, { onDelete: 'cascade' }),
  locale: varchar('locale', { length: 10 }).notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  overview: text('overview'),
  tagline: varchar('tagline', { length: 500 }),
  posterPath: varchar('poster_path', { length: 255 }),
  sourceLocale: varchar('source_locale', { length: 16 }).notNull(),
  isFallback: boolean('is_fallback').notNull().default(false),
  fetchedAt: timestamp('fetched_at').notNull(),
  ...timestamps,
}, t => [
  primaryKey({ name: 'movie_translations_pk', columns: [t.tmdbId, t.locale] }),
])

export const movieGenres = mysqlTable('movie_genres', {
  movieId: tmdbId('movie_id').notNull().references(() => movies.tmdbId, { onDelete: 'cascade' }),
  genreId: int('genre_id', { unsigned: true }).notNull(),
  position: smallint('position', { unsigned: true }).notNull(),
}, t => [
  primaryKey({ name: 'movie_genres_pk', columns: [t.movieId, t.genreId] }),
  index('movie_genres_genre_id_idx').on(t.genreId),
])

export const genreTranslations = mysqlTable('genre_translations', {
  genreId: int('genre_id', { unsigned: true }).notNull(),
  locale: varchar('locale', { length: 10 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  ...timestamps,
}, t => [
  primaryKey({ name: 'genre_translations_pk', columns: [t.genreId, t.locale] }),
])

// ─── Listas do TMDB (home) ───────────────────────────────────────────────────

/**
 * Listas prontas do TMDB exibidas na home ("popular", "top_rated"), por idioma: a primeira
 * página, compacta, em JSON (texto). Renovadas depois de TMDB_LISTS_TTL_SECONDS.
 */
export const tmdbLists = mysqlTable('tmdb_lists', {
  listKey: varchar('list_key', { length: 32 }).notNull(),
  locale: varchar('locale', { length: 10 }).notNull(),
  itemsJson: mediumtext('items_json').notNull(),
  fetchedAt: timestamp('fetched_at').notNull(),
}, t => [
  primaryKey({ name: 'tmdb_lists_pk', columns: [t.listKey, t.locale] }),
])

// ─── Listas do usuário ───────────────────────────────────────────────────────

const userMovieColumns = () => ({
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  movieId: tmdbId('movie_id').notNull().references(() => movies.tmdbId, { onDelete: 'cascade' }),
  visibility: varchar('visibility', { length: 16 }).notNull().default('public'),
  ...timestamps,
})

export const userWatchedMovies = mysqlTable('user_watched_movies', userMovieColumns(), t => [
  primaryKey({ name: 'user_watched_movies_pk', columns: [t.userId, t.movieId] }),
  index('user_watched_movies_movie_id_idx').on(t.movieId),
  index('user_watched_movies_user_created_idx').on(t.userId, t.createdAt),
])

export const moviesToBeWatched = mysqlTable('movies_to_be_watched', userMovieColumns(), t => [
  primaryKey({ name: 'movies_to_be_watched_pk', columns: [t.userId, t.movieId] }),
  index('movies_to_be_watched_movie_id_idx').on(t.movieId),
  index('movies_to_be_watched_user_created_idx').on(t.userId, t.createdAt),
])

export const userFavoriteMovies = mysqlTable('user_favorite_movies', userMovieColumns(), t => [
  primaryKey({ name: 'user_favorite_movies_pk', columns: [t.userId, t.movieId] }),
  index('user_favorite_movies_movie_id_idx').on(t.movieId),
  index('user_favorite_movies_user_created_idx').on(t.userId, t.createdAt),
])

export const reviews = mysqlTable('reviews', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  movieId: tmdbId('movie_id').notNull().references(() => movies.tmdbId, { onDelete: 'cascade' }),
  rating: tinyint('rating', { unsigned: true }).notNull(),
  review: text('review'),
  visibility: varchar('visibility', { length: 16 }).notNull().default('public'),
  ...timestamps,
}, t => [
  uniqueIndex('reviews_user_movie_unique').on(t.userId, t.movieId),
  index('reviews_user_created_idx').on(t.userId, t.createdAt),
  index('reviews_movie_id_idx').on(t.movieId),
])

/** Curtidas em reviews (uma por usuário por review). */
export const reviewLikes = mysqlTable('review_likes', {
  reviewId: uuid('review_id').notNull().references(() => reviews.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull(),
}, t => [
  primaryKey({ name: 'review_likes_pk', columns: [t.reviewId, t.userId] }),
  index('review_likes_user_id_idx').on(t.userId),
])

// ─── Amizades ────────────────────────────────────────────────────────────────

export const friendships = mysqlTable('friendships', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  friendId: uuid('friend_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  ...timestamps,
}, t => [
  uniqueIndex('friendships_user_friend_unique').on(t.userId, t.friendId),
  index('friendships_friend_status_idx').on(t.friendId, t.status),
])

export const friendRecommendations = mysqlTable('friend_recommendations', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  recommendedUserId: uuid('recommended_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reason: varchar('reason', { length: 255 }).notNull(),
  score: int('score').notNull().default(0),
  ...timestamps,
}, t => [
  uniqueIndex('friend_recommendations_user_recommended_unique').on(t.userId, t.recommendedUserId),
])

// ─── Ranking pessoal (perfil) ────────────────────────────────────────────────

/**
 * Top filmes do usuário, na ordem que ele escolheu (posição 1 = melhor), até RANKING_MAX.
 * As posições são sempre 1..N sem buracos (o service renumera ao remover e ao reordenar).
 */
export const userRankings = mysqlTable('user_rankings', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  movieId: tmdbId('movie_id').notNull().references(() => movies.tmdbId, { onDelete: 'cascade' }),
  position: smallint('position', { unsigned: true }).notNull(),
  ...timestamps,
}, t => [
  primaryKey({ name: 'user_rankings_pk', columns: [t.userId, t.movieId] }),
  index('user_rankings_user_position_idx').on(t.userId, t.position),
  index('user_rankings_movie_id_idx').on(t.movieId),
])

/** Tamanho máximo do ranking pessoal. */
export const RANKING_MAX = 100

// ─── Histórico de interações (feed do perfil) ────────────────────────────────

/**
 * Uma linha por ação do usuário, gravada no momento da ação (o histórico não muda quando a
 * lista muda depois). `visibility` é copiada do registro de origem.
 */
export const userActivities = mysqlTable('user_activities', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 16 }).notNull(),
  movieId: tmdbId('movie_id').references(() => movies.tmdbId, { onDelete: 'cascade' }),
  targetUserId: uuid('target_user_id').references(() => users.id, { onDelete: 'cascade' }),
  rating: tinyint('rating', { unsigned: true }),
  liked: boolean('liked').notNull().default(false),
  visibility: varchar('visibility', { length: 16 }).notNull().default('public'),
  createdAt: timestamp('created_at').notNull(),
}, t => [
  index('user_activities_user_created_idx').on(t.userId, t.createdAt),
  index('user_activities_movie_id_idx').on(t.movieId),
  index('user_activities_target_user_id_idx').on(t.targetUserId),
])

/**
 * review_like: quem curtiu (target_user = autor); review_liked: o autor recebeu a curtida
 * (target_user = quem curtiu). Os dois com o filme da review.
 */
export const ACTIVITY_TYPES = ['favorite', 'watched', 'to_watch', 'review', 'rating', 'follow', 'ranking', 'review_like', 'review_liked', 'recommendation', 'rec_liked'] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

/** Nota de 1 a 10 (reviews.rating). */
export const RATING_MIN = 1
export const RATING_MAX = 10

export const VISIBILITIES = ['private', 'friends', 'public'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const FRIENDSHIP_STATUSES = ['pending', 'accepted', 'blocked'] as const
export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number]

export type UserRow = typeof users.$inferSelect
export type UserOauthAccountRow = typeof userOauthAccounts.$inferSelect
export type MovieRow = typeof movies.$inferSelect
export type MovieTranslationRow = typeof movieTranslations.$inferSelect
export type ActivityRow = typeof userActivities.$inferSelect
