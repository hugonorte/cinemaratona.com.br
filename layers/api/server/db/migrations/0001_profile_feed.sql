CREATE TABLE `user_activities` (
	`id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`type` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`movie_id` bigint unsigned,
	`target_user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin,
	`rating` tinyint unsigned,
	`visibility` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'public',
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `user_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_favorite_movies` (
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`movie_id` bigint unsigned NOT NULL,
	`visibility` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'public',
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `user_favorite_movies_pk` PRIMARY KEY(`user_id`,`movie_id`)
);
--> statement-breakpoint
-- username: coluna nula primeiro, preenchida a partir do nome (sem acentos, [a-z0-9-]) e só então NOT NULL + UNIQUE.
ALTER TABLE `users` ADD `username` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;--> statement-breakpoint
UPDATE `users` SET `username` = LEFT(TRIM(BOTH '-' FROM LEFT(TRIM(BOTH '-' FROM REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(`name`), 'á', 'a'), 'à', 'a'), 'â', 'a'), 'ã', 'a'), 'ä', 'a'), 'é', 'e'), 'è', 'e'), 'ê', 'e'), 'ë', 'e'), 'í', 'i'), 'ì', 'i'), 'î', 'i'), 'ï', 'i'), 'ó', 'o'), 'ò', 'o'), 'ô', 'o'), 'õ', 'o'), 'ö', 'o'), 'ú', 'u'), 'ù', 'u'), 'û', 'u'), 'ü', 'u'), 'ç', 'c'), 'ñ', 'n'), '[^a-z0-9]+', '-')), 23)), 23);--> statement-breakpoint
UPDATE `users` SET `username` = 'cinefilo' WHERE `username` IS NULL OR `username` = '';--> statement-breakpoint
-- Nomes repetidos: o mais antigo fica com o nome limpo; os demais ganham um sufixo do próprio id.
UPDATE `users` u JOIN (
	SELECT `id`, ROW_NUMBER() OVER (PARTITION BY `username` ORDER BY `created_at`, `id`) AS rn FROM `users`
) d ON d.`id` = u.`id`
SET u.`username` = CONCAT(u.`username`, '-', RIGHT(u.`id`, 6))
WHERE d.rn > 1;--> statement-breakpoint
ALTER TABLE `users` MODIFY `username` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_username_unique` UNIQUE(`username`);--> statement-breakpoint
-- Nota passa de 1–5 para 1–10.
UPDATE `reviews` SET `rating` = `rating` * 2;--> statement-breakpoint
ALTER TABLE `user_activities` ADD CONSTRAINT `user_activities_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_activities` ADD CONSTRAINT `user_activities_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_activities` ADD CONSTRAINT `user_activities_target_user_id_users_id_fk` FOREIGN KEY (`target_user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_favorite_movies` ADD CONSTRAINT `user_favorite_movies_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_favorite_movies` ADD CONSTRAINT `user_favorite_movies_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `user_activities_user_created_idx` ON `user_activities` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `user_activities_movie_id_idx` ON `user_activities` (`movie_id`);--> statement-breakpoint
CREATE INDEX `user_activities_target_user_id_idx` ON `user_activities` (`target_user_id`);--> statement-breakpoint
CREATE INDEX `user_favorite_movies_movie_id_idx` ON `user_favorite_movies` (`movie_id`);--> statement-breakpoint
CREATE INDEX `user_favorite_movies_user_created_idx` ON `user_favorite_movies` (`user_id`,`created_at`);--> statement-breakpoint
-- Histórico inicial do feed a partir dos dados que já existem (UUID() só aqui: ids históricos).
INSERT INTO `user_activities` (`id`, `user_id`, `type`, `movie_id`, `target_user_id`, `rating`, `visibility`, `created_at`)
SELECT UUID(), `user_id`, 'watched', `movie_id`, NULL, NULL, `visibility`, `created_at` FROM `user_watched_movies`
UNION ALL
SELECT UUID(), `user_id`, 'to_watch', `movie_id`, NULL, NULL, `visibility`, `created_at` FROM `movies_to_be_watched`
UNION ALL
SELECT UUID(), `user_id`, IF(`review` IS NULL, 'rating', 'review'), `movie_id`, NULL, `rating`, `visibility`, `updated_at` FROM `reviews`
UNION ALL
SELECT UUID(), `user_id`, 'follow', NULL, `friend_id`, NULL, 'public', `updated_at` FROM `friendships` WHERE `status` = 'accepted';
