# FEGGO PROJ development and release workflow

This repository contains three separately built clients/services: the Flask API, the React website, and the Expo native app. A green CI run is a useful gate, not a substitute for real-device and production smoke tests.

## Run locally with Docker Desktop

1. Install Git, Docker Desktop (with Compose), and Visual Studio Code.
2. Open the repository root in VS Code.
3. Copy `backend/.env.example` to `backend/.env` if you also plan to run the API outside Docker. Do not commit real `.env` files.
4. From the repository root run `docker compose up --build`.
5. Open the website at `http://localhost:5173` and the API readiness endpoint at `http://localhost:5000/api/health`.
6. Stop with `docker compose down`. Keep the named database volume unless you intentionally want to erase the local database; `docker compose down -v` deletes it.

The compose file uses local-only development credentials and is not a production deployment. Change them if the machine is shared. To use the native Expo app on a physical phone, set `mobile/src/config.js` to the computer's LAN IP address (not `localhost`), ensure the phone and computer share a network, and use `npx expo start` from `mobile/`.

## Open and work in VS Code

Open the repository folder, accept the recommended extensions, and use Terminal → Run Task for the FEGGO PROJ tasks. The Flask debug configuration expects `backend/.env` and a Python environment with `backend/requirements.txt` installed. The recommended Python interpreter path is `backend/.venv/bin/python`; on Windows select `backend\\.venv\\Scripts\\python.exe` in VS Code if needed.

## GitHub workflow

- Create a private GitHub repository for the family project.
- Commit the source, migrations, docs, Docker files, and CI workflow; do not commit `.env`, database files, uploads, credentials, or build output.
- Push to `main`. GitHub Actions runs backend smoke checks, a web production build, and a mobile dependency/configuration check.
- Do not deploy until the workflow is green and a maintainer has reviewed the changes.

## Live deployment sequence

1. Provision a persistent MySQL database and Cloudinary media storage.
2. Apply every migration required by the release to the existing database before deploying the new API. `db.create_all()` does not add missing columns to existing tables.
3. Deploy the API, then verify `/api/health` reports both `ok` and `database: connected`.
4. Deploy the static web app and set the API's `FRONTEND_URL` and `CORS_ORIGINS` to its exact HTTPS origin.
5. Configure unique random `SECRET_KEY` and `JWT_SECRET_KEY` values (32+ characters), family `INVITE_CODE`, SMTP, Cloudinary, and TURN credentials where needed. Never paste secrets into GitHub source files or commit history.
6. Run the production checklist with two test accounts before inviting family members.

The included `render.yaml` is a starting blueprint. Confirm current provider pricing, persistent-disk support, private database networking, and service availability before creating paid resources. Do not assume a free plan can host the full stack.

## Release gates not satisfied by CI alone

- Native calling and in-app native voice recording are not implemented in this release. Web one-to-one calling is available; group calling needs an SFU media service.
- Push token storage and server-side send foundation exist, but native permission/token registration and device delivery need implementation and physical-device tests.
- Reels, livestreaming, end-to-end encryption, and production-grade abuse automation are not complete.
- Test iOS and Android permissions, upload/download behavior, call quality, push delivery, and database restore before production use.

## v20 migration and feature notes

For an existing MySQL volume, apply `database/migrations/012_message_soft_delete.sql` once before starting v20. New tables are created by SQLAlchemy at startup; `db.create_all()` does not add the two new `deleted_at` columns to existing message tables. Do not run this ALTER migration more than once.

v20 adds story reactions/replies, Reel view records/reporting, admin content-report and audit-log APIs, and message reaction/delete APIs. The mobile Stories viewer exposes story reactions and text replies. The web Reels feed records a view when a video becomes visible and lets viewers report a Reel. These additions are not a claim that every item in the wider product roadmap is complete.

## v21 migration and Stories notes

For an existing MySQL database, apply `database/migrations/013_story_video_media.sql` once before using video Stories. The migration adds `stories.media_type` with a default of `image`, preserving existing Stories. The migration is not run automatically by `db.create_all()`. New installations should use the updated `database/schema.sql`.

The web Stories composer accepts JPG/JPEG/PNG/WebP images and MP4/WebM videos (up to 50 MB). Video is stored and served in its uploaded format; this release does not transcode, generate thumbnails, or create adaptive-bitrate renditions. Native mobile Stories remain image-only until native video playback and upload are integrated and tested.
