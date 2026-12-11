-- Card shapes: how the stamp area splits into rows.
-- 0 means automatic (one row, or two even rows when card_layout = 'two-rows').
-- lib/program.mjs adds the column at runtime for existing databases, so this
-- file is the record of the change, not a step a human has to remember.
ALTER TABLE programs ADD COLUMN stamps_per_row INTEGER NOT NULL DEFAULT 0;
