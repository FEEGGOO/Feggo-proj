# FEGGO PROJ v23 — Messaging presence and Story upload UX

## Included
- Presence heartbeat: authenticated web sessions update `users.last_seen_at` every 45 seconds.
- Direct-message presence endpoint: `GET /api/users/<username>/presence`; presence is disclosed only when either account follows the other with an accepted relationship and neither blocks the other.
- Direct-message header shows Active now, last active timestamp, or Offline.
- User profiles include a Message action that opens a conversation using the exact account username.
- New conversation helper clarifies that the account username (not display name) is required; a leading `@` is accepted by the API.
- Story selection now displays a preview, filename, size, optional caption, and an explicit Share story action. Upload errors remain visible and accepted media types and sizes are checked before upload.

## Existing database migration
Apply exactly once to the existing MySQL database:

```powershell
Get-Content .\database\migrations\014_user_presence.sql | docker compose exec -T database sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" gather_local'
```

Do not rerun this migration after it succeeds. Fresh schema installs include `last_seen_at` in `database/schema.sql`.

## Install
Back up the project folder, preserve `.env` and Docker volumes, replace source files with this release, apply migration 014 once, then run:

```powershell
docker compose up --build
```

## Verification status
- Python source compilation: passed.
- ZIP integrity: verified after packaging.
- Backend pytest: not run successfully because Flask is not installed in the packaging environment.
- Frontend production build: not run successfully because the Vite dependency installation did not complete in the packaging environment.
- Runtime behavior must be confirmed in the user's Docker environment.
