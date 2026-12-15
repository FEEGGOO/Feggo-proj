-- Add video support to existing Stories while keeping old rows as images.
ALTER TABLE stories
  ADD COLUMN media_type VARCHAR(12) NOT NULL DEFAULT 'image' AFTER media_public_id;
