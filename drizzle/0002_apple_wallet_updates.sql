CREATE TABLE `apple_wallet_offer` (
	`id` integer PRIMARY KEY NOT NULL,
	`message` text NOT NULL,
	`revision` integer NOT NULL,
	CONSTRAINT "apple_wallet_offer_singleton" CHECK("apple_wallet_offer"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE `apple_wallet_registrations` (
	`device` text NOT NULL,
	`member_id` text NOT NULL,
	`push_token` text NOT NULL,
	PRIMARY KEY(`device`, `member_id`),
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `apple_wallet_token_idx` ON `apple_wallet_registrations` (`push_token`);