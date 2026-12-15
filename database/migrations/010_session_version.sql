-- Apply once to existing Gather databases before deploying v10.
-- Fresh databases already receive this column from database/schema.sql.
ALTER TABLE users
    ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;
