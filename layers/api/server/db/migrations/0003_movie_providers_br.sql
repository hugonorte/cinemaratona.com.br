ALTER TABLE `movies` ADD `providers_br_json` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;--> statement-breakpoint
ALTER TABLE `movies` ADD `providers_br_fetched_at` datetime(3);