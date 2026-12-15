-- Apply once to existing databases before deploying v20.
-- New v20 tables (story_reactions, story_replies, reel_views, content_reports,
-- audit_logs, message_reactions) are created by SQLAlchemy db.create_all().
ALTER TABLE direct_messages ADD COLUMN deleted_at DATETIME NULL;
ALTER TABLE group_messages ADD COLUMN deleted_at DATETIME NULL;
