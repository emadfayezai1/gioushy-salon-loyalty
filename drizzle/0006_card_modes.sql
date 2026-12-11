-- Card modes: what a stamp means. "stamps" collects marks, "points" collects a
-- number per visit, "discount" is a flat member discount with nothing to collect.
-- lib/program.mjs adds these columns at runtime too.
ALTER TABLE `programs` ADD COLUMN `mode` text NOT NULL DEFAULT 'stamps';
ALTER TABLE `programs` ADD COLUMN `points_per_visit` integer NOT NULL DEFAULT 1;
