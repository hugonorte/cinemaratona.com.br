CREATE TABLE `friend_recommendations` (
	`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`recommended_user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `friend_recommendations_id` PRIMARY KEY(`id`),
	CONSTRAINT `friend_recommendations_user_recommended_unique` UNIQUE(`user_id`,`recommended_user_id`)
);
--> statement-breakpoint
CREATE TABLE `friendships` (
	`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`friend_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`status` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `friendships_id` PRIMARY KEY(`id`),
	CONSTRAINT `friendships_user_friend_unique` UNIQUE(`user_id`,`friend_id`)
);
--> statement-breakpoint
CREATE TABLE `genre_translations` (
	`genre_id` int unsigned NOT NULL,
	`locale` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `genre_translations_pk` PRIMARY KEY(`genre_id`,`locale`)
);
--> statement-breakpoint
CREATE TABLE `movie_genres` (
	`movie_id` bigint unsigned NOT NULL,
	`genre_id` int unsigned NOT NULL,
	`position` smallint unsigned NOT NULL,
	CONSTRAINT `movie_genres_pk` PRIMARY KEY(`movie_id`,`genre_id`)
);
--> statement-breakpoint
CREATE TABLE `movie_translations` (
	`tmdb_id` bigint unsigned NOT NULL,
	`locale` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`title` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`overview` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`tagline` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`poster_path` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`source_locale` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`is_fallback` boolean NOT NULL DEFAULT false,
	`fetched_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `movie_translations_pk` PRIMARY KEY(`tmdb_id`,`locale`)
);
--> statement-breakpoint
CREATE TABLE `movies` (
	`tmdb_id` bigint unsigned NOT NULL,
	`original_title` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`original_language` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`release_date` date,
	`runtime` smallint unsigned,
	`vote_average` decimal(5,3),
	`vote_count` int unsigned,
	`origin_country_json` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`default_poster_path` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`backdrop_path` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`tmdb_payload` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`fetched_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `movies_tmdb_id` PRIMARY KEY(`tmdb_id`)
);
--> statement-breakpoint
CREATE TABLE `movies_to_be_watched` (
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`movie_id` bigint unsigned NOT NULL,
	`visibility` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'public',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `movies_to_be_watched_pk` PRIMARY KEY(`user_id`,`movie_id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`movie_id` bigint unsigned NOT NULL,
	`rating` tinyint unsigned NOT NULL,
	`review` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
	`visibility` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'public',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`),
	CONSTRAINT `reviews_user_movie_unique` UNIQUE(`user_id`,`movie_id`)
);
--> statement-breakpoint
CREATE TABLE `user_watched_movies` (
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`movie_id` bigint unsigned NOT NULL,
	`visibility` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'public',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `user_watched_movies_pk` PRIMARY KEY(`user_id`,`movie_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`email_verified_at` datetime(3),
	`password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`locale` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pt-BR',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `friend_recommendations` ADD CONSTRAINT `friend_recommendations_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `friend_recommendations` ADD CONSTRAINT `friend_recommendations_recommended_user_id_users_id_fk` FOREIGN KEY (`recommended_user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `friendships` ADD CONSTRAINT `friendships_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `friendships` ADD CONSTRAINT `friendships_friend_id_users_id_fk` FOREIGN KEY (`friend_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `movie_genres` ADD CONSTRAINT `movie_genres_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `movie_translations` ADD CONSTRAINT `movie_translations_tmdb_id_movies_tmdb_id_fk` FOREIGN KEY (`tmdb_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `movies_to_be_watched` ADD CONSTRAINT `movies_to_be_watched_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `movies_to_be_watched` ADD CONSTRAINT `movies_to_be_watched_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_watched_movies` ADD CONSTRAINT `user_watched_movies_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_watched_movies` ADD CONSTRAINT `user_watched_movies_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `friendships_friend_status_idx` ON `friendships` (`friend_id`,`status`);--> statement-breakpoint
CREATE INDEX `movie_genres_genre_id_idx` ON `movie_genres` (`genre_id`);--> statement-breakpoint
CREATE INDEX `movies_to_be_watched_movie_id_idx` ON `movies_to_be_watched` (`movie_id`);--> statement-breakpoint
CREATE INDEX `movies_to_be_watched_user_created_idx` ON `movies_to_be_watched` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_user_created_idx` ON `reviews` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_movie_id_idx` ON `reviews` (`movie_id`);--> statement-breakpoint
CREATE INDEX `user_watched_movies_movie_id_idx` ON `user_watched_movies` (`movie_id`);--> statement-breakpoint
CREATE INDEX `user_watched_movies_user_created_idx` ON `user_watched_movies` (`user_id`,`created_at`);