-- Multi-service cards: services belong to a program, and each customer keeps a
-- separate counter per service. lib/services.mjs creates these at runtime too.
CREATE TABLE IF NOT EXISTS `program_services` (
  `id` text PRIMARY KEY NOT NULL,
  `program_id` text NOT NULL,
  `name` text NOT NULL,
  `emoji` text NOT NULL DEFAULT '',
  `image_url` text NOT NULL DEFAULT '',
  `goal` integer NOT NULL DEFAULT 0,
  `reward_text` text NOT NULL DEFAULT '',
  `sort` integer NOT NULL DEFAULT 0,
  `active` integer NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS `member_services` (
  `member` text NOT NULL,
  `service_id` text NOT NULL,
  `program_id` text NOT NULL,
  `stamps` integer NOT NULL DEFAULT 0,
  `last` integer NOT NULL DEFAULT 0,
  PRIMARY KEY (`member`, `service_id`)
);
