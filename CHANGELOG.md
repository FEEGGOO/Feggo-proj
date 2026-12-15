# Changelog

## v19 — Family group administration (web)
- Added owner-only group rename and member-add operations.
- Added owner removal of non-owner members and ownership transfer.
- Exposed owner metadata to the web group UI and added a group settings panel.
- Updated feature documentation to distinguish shipped web Reels from remaining video/live/mobile work.


## v14 — Development, CI, and release foundations

- Added a non-root backend Docker image and a Docker Compose local stack for MySQL, Flask API, and Vite website.
- Added GitHub Actions checks for backend syntax/tests, production web build, and Expo dependency/config sanity.
- Added VS Code recommended extensions, workspace settings, runnable tasks, and Flask debug configuration.
- Added a practical development and release guide covering local setup, GitHub, Render sequencing, secrets, migrations, and real-device release gates.
- Added Docker build-context exclusions and API health checking in the local compose stack.
- No database migration required for these developer-tooling changes.
- Native mobile recording/calling, native push registration, group calling, and end-to-end encryption remain unfinished and are explicitly documented as such.

## v12 — Voice notes in family messaging

- Added audio attachment validation for WebM, OGG, MP3, M4A/MP4, WAV and AAC, including signature checks and a 15 MB limit.
- Added audio upload and playback support to direct and family-group message APIs without changing the existing database schema.
- Added browser microphone recording, review/removal before sending, and in-thread audio playback on the web app.
- Added native mobile playback handoff for received voice notes; in-app mobile recording is not yet implemented.
- Added API smoke checks for valid/invalid direct voice notes and group voice-note delivery.
- Audio files use the configured Cloudinary storage when enabled, or the local uploads directory in development. As with existing image URLs, media is not end-to-end encrypted or access-controlled by conversation membership at the file URL layer.

## v10 — Session security hardening

- Added per-account JWT session versions. Account suspension/deactivation and password changes invalidate tokens issued to other devices.
- Tokens without the current session-version claim are rejected, so sessions issued before this upgrade must sign in again.
- Added `database/migrations/010_session_version.sql` for existing MySQL installations.

## v13 — Short-lived private message media links

- Replaced direct/group message attachment URLs in API responses with signed, five-minute bearer links.
- Added a token-validated media route for local and Cloudinary-backed message attachments.
- Blocked the legacy public `/media/` route from serving local files referenced by direct or group messages.
- Added API smoke checks for signed direct/group media delivery, invalid token rejection, and legacy URL blocking.
- No database migration required. Signed links are bearer credentials and this is not end-to-end encryption; anyone holding an unexpired link can access that attachment.

# Changelog

## v9 — Push notification delivery foundation
- Added authenticated Expo push-token registration, reassignment, and removal endpoints.
- Added per-user device token storage with a unique token constraint and account-cascade cleanup.
- Added best-effort, asynchronous Expo push delivery for follow, follow-request, follow-accepted, like, comment, and repost activity. Push text avoids exposing comment contents or private post details on a lock screen.
- Added API smoke-test coverage for token validation, registration, idempotent registration, and removal.
- Native Expo permission/token acquisition and device-level validation remain a deployment step; this release does not claim that mobile push is ready until the app registers a real Expo token.


## Professional family-platform upgrade

- Rebranded the product interface as **FEGGO PROJ** using the supplied FEGGO GLOBAL SERVICES emblem while retaining the existing React/Flask/MySQL/Expo architecture.
- Added a family invitation-code gate that can be enabled through `INVITE_CODE` and is required by the production startup configuration.
- Added authenticated one-to-one audio/video call sessions and REST signalling endpoints for WebRTC offers, answers and ICE candidates.
- Added browser calling controls for incoming/outgoing calls, camera, microphone, answer, decline and hang-up.
- Added short-lived coturn REST credentials when TURN settings are configured; public STUN remains the local/default fallback.
- Added call-session expiry for unanswered rings and access checks so only the two call participants can access call signalling.
- Added basic security response headers and production configuration checks for secrets, database, CORS, frontend URL and Cloudinary.
- Added Render Blueprint configuration for the API, static React site and private MySQL 8 service with persistent disk, including the SPA route rewrite.
- Updated setup and deployment documentation, mobile registration invitation-code support, and backend smoke tests for calling.
- Excluded local environment secrets and generated environments from the deliverable archive.

## Known scope limits

This release is not a complete Instagram replacement. Reels, live streaming, group calls, native mobile calling and recording, screen sharing and end-to-end encryption are not implemented. Private message attachments use five-minute signed links from v13, but that is not end-to-end encryption. Web voice notes and chat photo attachments are implemented; native mobile voice-note recording remains pending. A basic administrator moderation center is included in v8. A call-history API exists, but there is no dedicated native call-history interface. Cloudinary-backed message attachments are proxied through the signed route; other media such as public posts/stories retain their existing URL access model.

## Verification status

- Python source syntax: checked.
- React/React Native JavaScript and JSX parse/transpile: checked.
- Render Blueprint YAML: parsed successfully.
- Full backend integration tests and production deployment: not executed in this environment because Python application dependencies could not be downloaded and no live MySQL/Cloudinary/Render accounts were connected.

## 2026-12-14 — Social features phase

- Added web image Stories with 24-hour expiry, viewer tracking, and owner deletion.
- Added private one-to-one text conversations with read receipts and five-second web refresh.
- Added Stories and Messages navigation and a responsive message inbox/thread UI.
- Added SQL definitions for `stories`, `story_views`, and `direct_messages`.
- Updated product feature status and documentation to distinguish delivered web features from remaining mobile and advanced social features.

## 2026-12-14 — Family group messaging

- Added private family group conversations, membership records, and group messages.
- Added authenticated APIs to create groups, list a member's groups, read group messages, and send messages.
- Group creation validates usernames and requires an accepted follow relationship between the creator and every invitee.
- Added Direct / Family groups tabs and a responsive group creation and chat experience to the web app.
- Added MySQL schema definitions for all group messaging tables.


## 2026-12-14 — Production hardening follow-up

- Made the API health check verify database connectivity so Render readiness does not report success while the database is unavailable.
- Tightened production database validation to require the configured `mysql+pymysql` driver and reject SQLite.
- Added production checks that reject weak/default application and JWT secrets.
- Hardened image uploads by checking the actual image format against its filename extension and rejecting images above a 40-megapixel processing limit.
- Corrected the API smoke-test fixture so its JPEG/PNG filename matches its actual image content.
- Expanded deployment guidance for database URLs, secrets, CORS, SMTP, TURN, backups, schema migrations and honest feature-scope disclosure.


## Mobile messaging and call-history API follow-up

- Added a native mobile Messages experience with direct conversations and family groups.
- Added a Messages shortcut on the mobile home screen and a Message action on member profiles.
- Added authenticated call-history retrieval for each participant, including completed call status and end time.
- Expanded backend smoke checks for call-history participant authorization.
- Updated the README to distinguish shipped web/mobile capabilities from work that remains incomplete.



## 2026-12-14 — Native mobile Stories

- Added a native mobile Stories screen backed by the existing authenticated Stories API.
- Added image selection, caption entry, upload, 24-hour story listing, story viewing, view tracking and owner deletion.
- Connected the mobile home story tray to the Stories experience instead of routing non-owner stories to the create-post screen.
- Added backend smoke checks for story creation, follower visibility, view tracking and owner-only deletion.
- Updated the feature matrix and production checklist to reflect native image Stories accurately.


## v7 — Family safety and account controls
- Added account blocking and unblocking endpoints. Blocking removes mutual follow relationships and notifications, hides profiles/search/feed content in both directions, prevents new direct messages and calls, and ends an active one-to-one call between the two accounts.
- Added user safety reports with validated reasons and an open review status. Reports are stored for an authorized moderation workflow; this release does not yet include a moderator dashboard or automated enforcement.
- Added API smoke tests for block, unblock, visibility, search, follow, call and report behavior.


## v8 — Administrator moderation center

- Added an explicit `admin_users` grant table; administrator access cannot be self-assigned through the public API.
- Added a server-side `promote_admin.py` command to grant access to an existing active account.
- Added admin-only overview and paginated report queue endpoints, report-state transitions, and account suspension/reactivation controls.
- Added a responsive web moderation center at `/admin` with report filtering and case status updates.
- Prevented administrators from suspending themselves or another administrator.
- Added API smoke-test coverage and updated the MySQL schema, feature matrix and deployment checklist.
- The console provides basic manual moderation, not a complete audit trail, automated abuse detection or appeals workflow.


## v11 — Image sharing in private messages
- Direct and family-group messages can now include an image attachment, with optional accompanying text.
- Reuses the project's image validation, size limits, optimization, and configured Cloudinary/local storage.
- Web and mobile messaging include image selection, attachment preview/removal, and inline image display.
- Added `database/migrations/011_message_image_attachments.sql` for existing databases and updated the fresh-install schema.
- Added API integration coverage for direct and group image attachments.


## FEGGO PROJ brand identity
- Applied the supplied FEGGO GLOBAL SERVICES emblem to the web favicon, web header, authentication screens, and Expo app icon/splash and native app headers.
- Updated customer-facing product naming, metadata, theme palette, package identities, and brand guidance.
- Kept existing database, API signing, and Docker volume identifiers stable to protect compatibility and local data.


## v17 — Web Reels foundation

- Added authenticated short-form video upload and feed for MP4/WebM (50 MB maximum).
- Added likes, comments, and owner-only Reel deletion.
- Added private-account visibility filtering and expiring signed playback links.
- Added a dedicated Reels page and navigation entry in the web app.
- Added database schema definitions; the backend startup `db.create_all()` creates the new tables on existing installations.
- Not yet included: transcoding/adaptive streaming, view counts, recommendation ranking, advanced moderation, and mobile Reels UI.


## v18 — Reels viewing experience
- Added viewport-aware autoplay and pause behavior for Reels.
- Added looped inline video playback and a feed-wide sound toggle (muted by default).
- Added tap-to-play/pause interaction and active-Reel visual state.
- Added paginated loading using the existing API page/has_more response.
- Kept the existing upload, like, comment, delete, and private-media flows.

## v20 – social interactions, analytics and moderation API

- Added story reactions and private text replies with expiry and visibility checks.
- Added per-account Reel view analytics and Reel reporting.
- Added administrator content-report review and audit-log endpoints.
- Added direct and family-group message reactions and sender-controlled delete-for-everyone (soft-delete) APIs.
- Added database migration `012_message_soft_delete.sql` for existing installations.
- Updated the feature matrix to distinguish API support from still-pending native clients and provider-dependent services.

### Not included / deployment blockers

- Live broadcasting and multi-party calls still need a configured LiveKit (or equivalent) media service and client SDKs.
- Native mobile calling, mobile Reels video playback, video Stories, highlights, and native push token lifecycle are not complete.
- Production rate limiting needs a shared Redis-backed limiter or edge gateway; per-process memory throttling is intentionally not presented as production protection.
- Video transcoding/adaptive streaming needs a managed media pipeline.

## v21 development checkpoint
- Stories now accept validated MP4 and WebM video uploads on the web, as well as existing image stories.
- Story payloads include `media_type`; the web viewer renders video with inline playback, controls, and looping.
- Video story files are removed through the video storage provider when a story expires or is deleted.
- Added database migration `013_story_video_media.sql` for existing installations.
- This release does not transcode video or provide adaptive bitrate streaming; uploaded source files are served as-is.

## v22 — Interaction and media routing repair
- Changed local media and signed private-media URLs to same-origin relative URLs.
- Added Vite proxy routes for `/api` and `/media` to the Flask API container.
- Changed browser API calls to use the same-origin `/api` base path.
- Added direct and group message reaction controls and sender-side delete-for-everyone controls in the web UI.
- Exposed direct-message read status in the conversation view.
- Added story reaction and reply controls to the web story viewer.
- Kept media authorization on the backend; private message/reel media still use signed, expiring URLs.

Validation: Python source compilation passed. Full Flask integration tests and Vite production build were not run because Flask dependencies were not installed and npm dependency installation timed out in the build environment.


## v23 — Messaging presence and Story upload UX
- Added last-seen presence storage and authenticated heartbeat/presence endpoints.
- Added online/last-active status in direct-message headers for connected users.
- Added a Message action on other users' profiles, linking with the exact username.
- Clarified new-conversation input to require an exact username (not a display name).
- Changed Story upload to a select → preview → caption → Share flow with visible errors, type/size validation, and progress state.
- Added `database/migrations/014_user_presence.sql`; apply once to existing databases.
