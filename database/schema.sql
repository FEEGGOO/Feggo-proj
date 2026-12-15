-- IG Project - MySQL schema (generated from the backend models)
-- Optional: the backend also creates these tables automatically on first start.
CREATE DATABASE IF NOT EXISTS ig_project CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ig_project;

CREATE TABLE token_blocklist (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	jti VARCHAR(64) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE UNIQUE INDEX ix_token_blocklist_jti ON token_blocklist (jti);

CREATE TABLE users (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	username VARCHAR(30) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	is_active BOOL NOT NULL, 
	is_verified BOOL NOT NULL, 
	session_version INTEGER NOT NULL DEFAULT 1, 
	created_at DATETIME NOT NULL, 
	last_seen_at DATETIME NULL,
	PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_users_last_seen_at ON users (last_seen_at);
CREATE UNIQUE INDEX ix_users_email ON users (email);
CREATE UNIQUE INDEX ix_users_username ON users (username);

CREATE TABLE follows (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	follower_id INTEGER NOT NULL, 
	following_id INTEGER NOT NULL, 
	status VARCHAR(10) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_follow_pair UNIQUE (follower_id, following_id), 
	CONSTRAINT ck_follow_not_self CHECK (follower_id <> following_id), 
	FOREIGN KEY(follower_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(following_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_follows_follower_id ON follows (follower_id);
CREATE INDEX ix_follows_following_id ON follows (following_id);

CREATE TABLE posts (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	caption TEXT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_posts_created_at ON posts (created_at);
CREATE INDEX ix_posts_user_id ON posts (user_id);

CREATE TABLE profiles (
	user_id INTEGER NOT NULL, 
	full_name VARCHAR(80) NOT NULL, 
	bio VARCHAR(300) NOT NULL, 
	profile_picture_url VARCHAR(500), 
	profile_picture_public_id VARCHAR(255), 
	is_private BOOL NOT NULL, 
	PRIMARY KEY (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


CREATE TABLE comments (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	post_id INTEGER NOT NULL, 
	body VARCHAR(1000) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_comments_post_id ON comments (post_id);

CREATE TABLE likes (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	post_id INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_like_user_post UNIQUE (user_id, post_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_likes_post_id ON likes (post_id);

CREATE TABLE notifications (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	receiver_id INTEGER NOT NULL, 
	sender_id INTEGER NOT NULL, 
	type VARCHAR(20) NOT NULL, 
	post_id INTEGER, 
	comment_preview VARCHAR(120), 
	is_read BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(receiver_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(sender_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_notifications_created_at ON notifications (created_at);
CREATE INDEX ix_notifications_receiver_id ON notifications (receiver_id);

CREATE TABLE push_devices (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    expo_push_token VARCHAR(255) NOT NULL,
    platform VARCHAR(12) NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_push_device_token UNIQUE (expo_push_token),
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_push_devices_user_id ON push_devices (user_id);


CREATE TABLE post_images (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	post_id INTEGER NOT NULL, 
	url VARCHAR(500) NOT NULL, 
	public_id VARCHAR(255), 
	position INTEGER NOT NULL, 
	width INTEGER, 
	height INTEGER, 
	PRIMARY KEY (id), 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_post_images_post_id ON post_images (post_id);

CREATE TABLE reposts (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	post_id INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_repost_user_post UNIQUE (user_id, post_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_reposts_post_id ON reposts (post_id);

CREATE TABLE saved_posts (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	post_id INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_saved_user_post UNIQUE (user_id, post_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX ix_saved_posts_post_id ON saved_posts (post_id);

-- One-to-one audio/video calling (WebRTC media is peer-to-peer; only signalling is stored).
CREATE TABLE call_sessions (
    id INTEGER NOT NULL AUTO_INCREMENT,
    caller_id INTEGER NOT NULL,
    callee_id INTEGER NOT NULL,
    mode VARCHAR(10) NOT NULL DEFAULT 'video',
    status VARCHAR(12) NOT NULL DEFAULT 'ringing',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    ended_at DATETIME,
    PRIMARY KEY (id),
    FOREIGN KEY (caller_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (callee_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_call_not_self CHECK (caller_id <> callee_id),
    CONSTRAINT ck_call_mode CHECK (mode IN ('audio', 'video')),
    CONSTRAINT ck_call_status CHECK (status IN ('ringing', 'active', 'ended', 'declined', 'missed')),
    INDEX ix_call_sessions_caller_id (caller_id),
    INDEX ix_call_sessions_callee_id (callee_id),
    INDEX ix_call_sessions_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE call_signals (
    id INTEGER NOT NULL AUTO_INCREMENT,
    call_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    kind VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (call_id) REFERENCES call_sessions (id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_call_signal_kind CHECK (kind IN ('offer', 'answer', 'ice-candidate')),
    INDEX ix_call_signals_call_id (call_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Stories expire 24 hours after creation. Expired rows can be cleaned periodically.
CREATE TABLE stories (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    media_url VARCHAR(500) NOT NULL,
    media_public_id VARCHAR(255),
    media_type VARCHAR(12) NOT NULL DEFAULT 'image',
    caption VARCHAR(300) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL,
    expires_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_stories_user_id (user_id),
    INDEX ix_stories_expires_at (expires_at),
    INDEX ix_stories_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE story_views (
    id INTEGER NOT NULL AUTO_INCREMENT,
    story_id INTEGER NOT NULL,
    viewer_id INTEGER NOT NULL,
    viewed_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_story_viewer UNIQUE (story_id, viewer_id),
    FOREIGN KEY (story_id) REFERENCES stories (id) ON DELETE CASCADE,
    FOREIGN KEY (viewer_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_story_views_story_id (story_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Direct messages are private between the sender and recipient. read_at supports read receipts.
CREATE TABLE direct_messages (
    id INTEGER NOT NULL AUTO_INCREMENT,
    sender_id INTEGER NOT NULL,
    recipient_id INTEGER NOT NULL,
    body VARCHAR(2000) NOT NULL DEFAULT '',
    attachment_url VARCHAR(500),
    attachment_type VARCHAR(30),
    created_at DATETIME NOT NULL,
    read_at DATETIME,
    PRIMARY KEY (id),
    FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (recipient_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_direct_messages_sender_id (sender_id),
    INDEX ix_direct_messages_recipient_id (recipient_id),
    INDEX ix_direct_messages_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Private family group conversations.
CREATE TABLE group_conversations (
    id INTEGER NOT NULL AUTO_INCREMENT,
    name VARCHAR(80) NOT NULL,
    created_by INTEGER NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE group_members (
    id INTEGER NOT NULL AUTO_INCREMENT,
    group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    joined_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_group_member UNIQUE (group_id, user_id),
    FOREIGN KEY (group_id) REFERENCES group_conversations (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_group_members_group_id (group_id),
    INDEX ix_group_members_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE group_messages (
    id INTEGER NOT NULL AUTO_INCREMENT,
    group_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    body VARCHAR(2000) NOT NULL DEFAULT '',
    attachment_url VARCHAR(500),
    attachment_type VARCHAR(30),
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (group_id) REFERENCES group_conversations (id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_group_messages_group_id (group_id),
    INDEX ix_group_messages_sender_id (sender_id),
    INDEX ix_group_messages_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Account blocks are directional records; visibility and direct contact are mutually restricted.
CREATE TABLE user_blocks (
    id INTEGER NOT NULL AUTO_INCREMENT,
    blocker_id INTEGER NOT NULL,
    blocked_id INTEGER NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_user_block_pair UNIQUE (blocker_id, blocked_id),
    CONSTRAINT ck_user_block_not_self CHECK (blocker_id <> blocked_id),
    FOREIGN KEY (blocker_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_user_blocks_blocker_id (blocker_id),
    INDEX ix_user_blocks_blocked_id (blocked_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Reports are retained as open cases until an authorized moderation workflow reviews them.
CREATE TABLE moderation_reports (
    id INTEGER NOT NULL AUTO_INCREMENT,
    reporter_id INTEGER NOT NULL,
    reported_user_id INTEGER NOT NULL,
    post_id INTEGER,
    reason VARCHAR(40) NOT NULL,
    details VARCHAR(1000) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (reporter_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (reported_user_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE SET NULL,
    INDEX ix_moderation_reports_reporter_id (reporter_id),
    INDEX ix_moderation_reports_reported_user_id (reported_user_id),
    INDEX ix_moderation_reports_post_id (post_id),
    INDEX ix_moderation_reports_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Explicit administrator grants. Never grant this role from a public API.
CREATE TABLE admin_users (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    granted_at DATETIME NOT NULL,
    granted_by INTEGER,
    PRIMARY KEY (id),
    UNIQUE KEY uq_admin_users_user_id (user_id),
    CONSTRAINT fk_admin_users_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_admin_users_granted_by FOREIGN KEY (granted_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX ix_admin_users_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- Short-form video posts (Reels).
CREATE TABLE reels (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    caption VARCHAR(2200) NOT NULL DEFAULT '',
    video_url VARCHAR(700) NOT NULL,
    video_public_id VARCHAR(255),
    video_format VARCHAR(8) NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX ix_reels_user_id (user_id),
    INDEX ix_reels_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE reel_likes (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    reel_id INTEGER NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_reel_like_user UNIQUE (user_id, reel_id),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (reel_id) REFERENCES reels (id) ON DELETE CASCADE,
    INDEX ix_reel_likes_reel_id (reel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE reel_comments (
    id INTEGER NOT NULL AUTO_INCREMENT,
    user_id INTEGER NOT NULL,
    reel_id INTEGER NOT NULL,
    body VARCHAR(1000) NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (reel_id) REFERENCES reels (id) ON DELETE CASCADE,
    INDEX ix_reel_comments_reel_id (reel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
