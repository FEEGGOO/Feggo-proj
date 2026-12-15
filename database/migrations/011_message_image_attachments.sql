-- Run once on existing Gather databases before deploying v11.
ALTER TABLE direct_messages
  MODIFY body VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN attachment_url VARCHAR(500) NULL,
  ADD COLUMN attachment_type VARCHAR(30) NULL;

ALTER TABLE group_messages
  MODIFY body VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN attachment_url VARCHAR(500) NULL,
  ADD COLUMN attachment_type VARCHAR(30) NULL;
