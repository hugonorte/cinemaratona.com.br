CREATE TABLE `user_rankings` (
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`movie_id` bigint unsigned NOT NULL,
	`position` smallint unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `user_rankings_pk` PRIMARY KEY(`user_id`,`movie_id`)
);
--> statement-breakpoint
ALTER TABLE `user_rankings` ADD CONSTRAINT `user_rankings_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_rankings` ADD CONSTRAINT `user_rankings_movie_id_movies_tmdb_id_fk` FOREIGN KEY (`movie_id`) REFERENCES `movies`(`tmdb_id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `user_rankings_user_position_idx` ON `user_rankings` (`user_id`,`position`);--> statement-breakpoint
CREATE INDEX `user_rankings_movie_id_idx` ON `user_rankings` (`movie_id`);