CREATE TABLE `review_likes` (
	`review_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `review_likes_pk` PRIMARY KEY(`review_id`,`user_id`)
);
--> statement-breakpoint
ALTER TABLE `review_likes` ADD CONSTRAINT `review_likes_review_id_reviews_id_fk` FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `review_likes` ADD CONSTRAINT `review_likes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `review_likes_user_id_idx` ON `review_likes` (`user_id`);