-- Multi-program foundation (stage 1).
-- D1 has no migration runner at runtime, so the worker runs the same statements
-- itself through lib/program.mjs#ensureProgramSchema: guarded by PRAGMA
-- table_info, safe to run twice, and never exposed as a public endpoint.
CREATE TABLE IF NOT EXISTS `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`created` integer DEFAULT 0 NOT NULL,
	`shop_name` text DEFAULT '' NOT NULL,
	`color` text DEFAULT '' NOT NULL,
	`text_color` text DEFAULT '' NOT NULL,
	`logo_url` text DEFAULT '' NOT NULL,
	`wide_logo_url` text DEFAULT '' NOT NULL,
	`goal` integer DEFAULT 5 NOT NULL,
	`discount` integer DEFAULT 100 NOT NULL,
	`reward_text` text DEFAULT '' NOT NULL,
	`offer_text` text DEFAULT '' NOT NULL,
	`cooldown_hours` integer DEFAULT 24 NOT NULL,
	`validity_days` integer DEFAULT 0 NOT NULL,
	`stamp_filled` text DEFAULT '●' NOT NULL,
	`stamp_empty` text DEFAULT '○' NOT NULL,
	`stamps_label` text DEFAULT 'الأختام' NOT NULL,
	`points_label` text DEFAULT 'Visits · الزيارات' NOT NULL,
	`reward_label` text DEFAULT 'المكافأة' NOT NULL,
	`offer_label` text DEFAULT 'Current offer · العرض الحالي' NOT NULL,
	`scan_caption` text DEFAULT 'امسح للختم' NOT NULL,
	`card_layout` text DEFAULT 'row' NOT NULL,
	`google_class_id` text DEFAULT '' NOT NULL,
	`class_suffix` text DEFAULT 'gioushy' NOT NULL,
	`table_key` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE `members` ADD COLUMN `program_id` text DEFAULT 'gioushy' NOT NULL;
