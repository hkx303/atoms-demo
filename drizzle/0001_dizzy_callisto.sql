ALTER TABLE `generated_apps` ADD `source_code` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `generated_apps` ADD `product_spec` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `generated_apps` ADD `agent_events` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `generated_apps` ADD `review` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `generated_apps` ADD `provider` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE `generated_apps` ADD `model` text DEFAULT 'template' NOT NULL;