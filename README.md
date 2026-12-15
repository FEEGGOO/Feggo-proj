# FEGGO PROJ — Family Social Network

FEGGO PROJ is a photo-sharing social app (photo-sharing and social networking experience) with **three parts in one repository**:

| Folder      | What it is                                   | Tech                                   |
| ----------- | -------------------------------------------- | -------------------------------------- |
| `backend/`  | REST API                                     | Python **Flask**, **MySQL**, JWT, Cloudinary |
| `frontend/` | Website                                      | **React** (Vite)                       |
| `mobile/`   | Phone app (iOS + Android)                    | **React Native** (Expo)                |
| `database/` | `schema.sql` (all tables)                    | MySQL                                  |
| `docs/`     | Requirements and technical spec              |                                        |

**Nobody can use the system without an account.** Every API route except register, login and
password reset requires a login token; both apps show only the login / sign-up screens until you are
logged in. (This is enforced on the server, not just hidden in the screens.)

> New here? Open **[STEP_BY_STEP_GUIDE.md](STEP_BY_STEP_GUIDE.md)** and follow it from the top.

## Local development and release tooling

The repository now includes a Docker Compose development stack, VS Code workspace tasks/debug configuration, and GitHub Actions CI checks. See [`docs/DEVELOPMENT_AND_RELEASE.md`](docs/DEVELOPMENT_AND_RELEASE.md) for the exact local setup, GitHub workflow, and live deployment sequence. From the repository root, start the local stack with `docker compose up --build`; the web app is at `http://localhost:5173` and the API at `http://localhost:5000`. These are development defaults, not production credentials.


## Features

Accounts (registration, login, logout, email verification, password recovery, account updates,
deactivation and deletion) · Profiles (photo, name, username, bio, counts, public/private) · Multi-photo
posts, captions, likes, comments, follows, private-account requests, reposts, share links and saved posts
· Home feed, Explore, search and suggested accounts · Notifications · 24-hour image Stories with viewer
tracking · Web direct and family-group text messaging · Web one-to-one voice/video calling using WebRTC
· Mobile feed, profiles, post creation, notifications, settings and direct/family-group text messaging
· Image validation and Cloudinary storage (local-folder fallback for development).

## Quick start (3 terminals)

```bash
# 1. backend            (needs MySQL running - see the guide)
cd backend && python -m venv venv && venv\Scripts\activate     # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env      # macOS/Linux: cp .env.example .env   -> then edit it
python seed.py              # optional demo data
python run.py

# 2. website
cd frontend && npm install && npm run dev        # http://localhost:5173

# 3. phone app
cd mobile && npm install && npx expo start       # scan the QR code with the Expo Go app
```

Demo login after `python seed.py`:  **sofia.bennett** / **Password123!**

## Test the backend

```bash
cd backend && python tests/test_api.py     # automated API smoke checks; uses a throw-away database
```

## API summary

All paths start with `/api`. Everything except the first group needs the header `Authorization: Bearer <token>`.

| Public                       |                                      |
| ---------------------------- | ------------------------------------ |
| `POST /auth/register`        | create account                       |
| `POST /auth/login`           | log in (username or e-mail)          |
| `POST /auth/forgot-password` `POST /auth/reset-password` `POST /auth/verify-email` | account recovery |

| Protected |  |
| --- | --- |
| `POST /auth/logout`, `GET /auth/me`, `PUT /auth/account`, `POST /auth/deactivate`, `DELETE /auth/account` | account |
| `GET/PUT /users/profile`, `GET /users/<username>`, `/posts`, `/reposts`, `/followers`, `/following` | profiles |
| `POST/DELETE /users/<username>/follow`, `GET /users/suggestions`, `GET /users/requests` | follows |
| `POST/GET /posts`, `GET /posts/explore`, `GET /posts/saved`, `GET/PUT/DELETE /posts/<id>` | posts |
| `POST/DELETE /posts/<id>/like`, `/repost`, `/save` | interactions |
| `GET/POST /posts/<id>/comments`, `DELETE /comments/<id>` | comments |
| `GET /notifications`, `POST /notifications/read-all` | notifications |
| `GET/POST /stories`, `POST /stories/<id>/view`, `DELETE /stories/<id>` | 24-hour stories |
| `GET /messages/conversations`, `GET/POST /messages/<username>` | private direct messages |
| `GET/POST /groups`, `GET /groups/<id>`, `POST /groups/<id>/messages` | family group messages |
| `GET /calls`, `GET /calls/history`, `POST /calls`, `POST /calls/<id>/{answer,decline,end}`, `/signals`, `/ice-servers` | authenticated one-to-one call signalling |
| `GET /search?q=` | search |

## Current scope and limitations

The website includes image-only 24-hour Stories, direct and family-group messages with photo and browser-recorded voice-note attachments, and one-to-one browser voice/video calls. The native mobile app includes image-only Stories, direct and family-group messaging with photo attachments, and playback handoff for received voice notes; in-app mobile voice recording and native calling are not yet implemented. Browser calling uses WebRTC for media
and the Flask API for authenticated signalling. It requires HTTPS (except localhost), user-granted
camera/microphone access, and a TURN service for reliable connections across restrictive networks.

This is an original family social platform inspired by familiar social-network patterns, not a complete
Instagram clone. Reels/short-video publishing, livestreaming, group voice/video calls, mobile-native
calling and recording, end-to-end encrypted messaging, full native push-notification registration,
advanced moderation automation and a full audit trail are not shipped. The web admin console supports report triage and account suspension for explicitly granted administrators. Account blocking and user
report submission are implemented in v7, but submitted reports still require manual review.

For an existing MySQL database, Flask `db.create_all()` creates missing tables at startup; it does not
alter existing columns and is not a migration system. Back up production data before schema changes.

## Git workflow for the team

See section 10 of the step-by-step guide (branches, commits, pull requests).

## Family groups

The web and mobile Messages experiences include Direct and Family groups. A member can create a named group and add up to 30 existing members by username. For privacy, each invitee must already have an accepted follow relationship with the creator (either direction). Only group members can list, read, or send messages in that group. Web and mobile support text and photo attachments; web supports voice-note recording, while mobile can play received voice notes but cannot record them in-app yet. Reactions, granular group administration and group-message read receipts remain future work.

The API creates the `group_conversations`, `group_members`, and `group_messages` tables through SQLAlchemy `db.create_all()` at startup. If you manage schema manually, the matching MySQL DDL is appended to `database/schema.sql`.

## Validation notes for this release

For v14, all 26 backend Python files passed Python syntax compilation and AST parsing. The JSON manifests/settings and the GitHub Actions, Render, and Docker Compose YAML files parsed successfully. The frontend and mobile package-lock roots match their package manifests. The ZIP archive integrity was checked after packaging. The backend smoke-test script could not run in this environment because Flask is not installed; frontend/mobile production builds and native device tests were also not run because dependencies and device runtimes are unavailable here. GitHub Actions is configured to run the backend smoke checks, web build, and mobile dependency/configuration checks after the project is pushed to GitHub. Treat a green CI run and the manual production checklist as release gates, not as proof of complete Instagram parity.

## Production readiness notes

Before deploying a family instance, follow [`docs/PRODUCTION_CHECKLIST.md`](docs/PRODUCTION_CHECKLIST.md).

1. Create a persistent MySQL 8 database and set `DATABASE_URL` to
   `mysql+pymysql://USER:PASSWORD@HOST:PORT/DATABASE`. URL-encode special
   characters in the username or password.
2. Generate independent random values of at least 32 characters for
   `SECRET_KEY` and `JWT_SECRET_KEY`. Never reuse the example values.
3. Set `ENVIRONMENT=production`, `FRONTEND_URL` to the deployed HTTPS website,
   and `CORS_ORIGINS` to the exact HTTPS website origin (no wildcard).
4. Set a private `INVITE_CODE`, configure Cloudinary, and configure a real SMTP
   provider (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`)
   so verification and password-recovery emails can be delivered.
5. Configure TURN credentials for reliable calls across restrictive networks.
   STUN-only calling is not guaranteed to connect on every mobile carrier,
   office network, or symmetric NAT.
6. Back up the database before upgrades. `db.create_all()` creates missing
   tables; it is not a schema migration system and does not alter existing
   columns. Use a reviewed migration before changing an existing schema.
7. Test registration, email verification, password recovery, photo upload,
   private-account visibility, messaging, stories and calls with two separate
   accounts before inviting the family.

The `/api/health` endpoint now checks database connectivity and returns HTTP
503 when the database is unavailable. Render can use this as the API readiness
check.

### Known product limitations

The native mobile app supports photo attachments in direct and family-group conversations, received voice-note playback handoff, and image-only Stories.
Native voice/video calling is not implemented. Web calling remains one-to-one WebRTC; TURN is
strongly recommended for real-world reliability. Stories expire after 24 hours on web and mobile.
Reels, live streaming, group calls, native mobile calling and voice recording, end-to-end encryption, automated moderation, a full moderation audit trail and native push-token registration are not complete. Private message attachments use short-lived signed links, but are not end-to-end encrypted. Account blocking and reporting are implemented; the administrator console provides manual report triage and account suspension. Do not describe unfinished features as shipped in a public demo.


### v7 family safety API
- `GET /api/users/blocks` — list accounts you blocked.
- `POST /api/users/<username>/block` — block an account.
- `DELETE /api/users/<username>/block` — unblock an account.
- `POST /api/users/<username>/report` — submit a report with `reason` (`spam`, `harassment`, `hate`, `nudity`, `violence`, `scam`, `impersonation`, `other`) and optional `details` (up to 1000 characters).

Blocking is mutual for profile/content visibility and prevents direct messages and one-to-one calls. Existing group conversations are not automatically modified. Reports can be triaged through the administrator console; assign a trusted maintainer to review them before opening registration beyond trusted family members.


### v8 administrator console

After registering the account that should manage the family community, run this command from `backend/`:

```bash
python promote_admin.py <username>
```

This server-side command grants the administrator role to an existing active account. There is no public self-promotion endpoint. Sign in with that account and visit `/admin` to review reports, change report states (`open`, `reviewing`, `resolved`, `dismissed`), and suspend or reactivate ordinary accounts. Administrators cannot suspend themselves or another administrator. The API endpoints are `GET /api/admin/overview`, `GET /api/admin/reports`, `PATCH /api/admin/reports/<id>`, and `PATCH /api/admin/users/<id>/status`. The `admin_users` table is created by SQLAlchemy on startup; manual database installations should also apply the matching DDL in `database/schema.sql`.


### Push notifications (v9 foundation)
The API stores Expo push tokens at `POST /api/notifications/devices` and removes them at `DELETE /api/notifications/devices`. Social notification events trigger best-effort Expo push sends when a device token has been registered. Push payloads intentionally use generic text so lock screens do not reveal private comment or post content. The current mobile client still needs the Expo Notifications permission/token registration flow; follow the **Push notifications (v9)** section in `docs/PRODUCTION_CHECKLIST.md` before treating mobile push as enabled.


### v10 session security migration

Before deploying v10 to an existing MySQL database, run `database/migrations/010_session_version.sql` once. This adds the `users.session_version` column used to revoke sessions across devices after suspension, deactivation, or password changes. All previously issued JWTs will require users to sign in again after this upgrade. Fresh installations already include the column in `database/schema.sql`.


### v11 — Message image attachments
Direct messages and family-group conversations now support image attachments with optional text. The web and mobile apps can select a photo, preview it before sending, remove it, and view shared images in the conversation. On an existing database, run `database/migrations/011_message_image_attachments.sql` once before deploying. Image uploads use the same validation and storage configuration as posts and stories.


### v13 — Private message media
Direct and family-group attachment URLs are now short-lived signed links (five minutes) issued only when an authorized participant reads the conversation. Legacy local `/media/` URLs for message attachments are blocked to prevent bypassing the signed route. This is access-controlled delivery, not end-to-end encryption; anyone who obtains a still-valid signed link can open it until it expires. Cloudinary remains the underlying storage provider, and media links must be served over HTTPS in production. No database migration is required.

### v12 — Voice notes
Direct and family-group messages accept validated audio attachments (WebM, OGG, MP3, M4A/MP4, WAV and AAC; maximum 15 MB) with optional accompanying text. On the website, users can record from the microphone, stop and send the clip, or remove it before sending. Web playback is inline. The mobile app currently hands received audio to the device's audio handler; native in-app recording is not included yet. No database migration is required because the existing attachment URL/type fields are reused. Microphone recording requires a secure HTTPS origin (or localhost) and browser permission.

Audio media follows the existing media storage model: Cloudinary in production or local uploads in development. Message attachment URLs are protected by the short-lived signed delivery introduced in v13; this is not end-to-end encryption.


### Reels (web beta)

The web app includes an initial short-video feature at `/reels`. Signed-in users can upload MP4 or WebM files up to 50 MB, write captions, like and comment, and delete their own clips. Private-account visibility is applied by the API and playback URLs expire after 15 minutes. This is a web beta, not yet a full Instagram-style Reels system: transcoding, adaptive bitrate delivery, recommendation ranking, view analytics, content moderation workflows, and native mobile Reels are not implemented yet.

### v22 local media/API routing
The web client now uses same-origin `/api` and `/media` paths. In Docker development, Vite proxies these paths to the `api` service. This avoids returning container-internal hostnames or relying on browser access to a separately hard-coded API origin. If changing this proxy, keep `/api` and `/media` routed to the Flask service.


### v23 update
Existing databases must apply `database/migrations/014_user_presence.sql` once to enable online/last-active indicators. Fresh installations include `last_seen_at` in `database/schema.sql`. Story uploads now show a preview and explicit Share button after selecting media.
