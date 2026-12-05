CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`stamps` integer DEFAULT 0 NOT NULL,
	`last` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_phone_unique` ON `members` (`phone`);--> statement-breakpoint
CREATE TABLE `rewards` (
	`id` text PRIMARY KEY NOT NULL,
	`member` text NOT NULL,
	`service` text NOT NULL,
	`time` integer NOT NULL,
	`discount` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`goal` integer NOT NULL,
	`discount` integer NOT NULL
);
