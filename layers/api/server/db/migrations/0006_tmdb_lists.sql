CREATE TABLE `tmdb_lists` (
	`list_key` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`locale` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`items_json` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
	`fetched_at` datetime(3) NOT NULL,
	CONSTRAINT `tmdb_lists_pk` PRIMARY KEY(`list_key`,`locale`)
);
