-- Work input is independent of the conversation and never enters model context.
ALTER TABLE session ADD COLUMN work_draft TEXT NOT NULL DEFAULT '';
