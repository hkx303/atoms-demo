CREATE TABLE `generation_quotas` (
	`identity` text NOT NULL,
	`quota_date` text NOT NULL,
	`usage_count` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`identity`, `quota_date`)
);
