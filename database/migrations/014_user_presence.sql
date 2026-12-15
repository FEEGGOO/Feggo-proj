ALTER TABLE users ADD COLUMN last_seen_at DATETIME NULL;
CREATE INDEX ix_users_last_seen_at ON users (last_seen_at);
