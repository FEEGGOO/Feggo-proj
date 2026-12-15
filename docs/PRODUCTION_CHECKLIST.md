# FEGGO PROJ production launch checklist

Use this checklist before inviting family members or publishing the project as a portfolio demo.

## 0. Source and build gate

- [ ] Push the reviewed source to a private GitHub repository.
- [ ] Confirm the GitHub Actions workflow is green for backend tests, web build, and mobile dependency/config checks.
- [ ] Open the repository root in VS Code and confirm the documented local Docker Compose stack works.
- [ ] Confirm no `.env`, database dump, upload, private key, or credential is tracked by Git.

## 1. Services and secrets

- [ ] Create the Render Blueprint from the repository root.
- [ ] Confirm the MySQL private service and its persistent disk are healthy.
- [ ] Set `DATABASE_URL` on the API to the private MySQL address using the `mysql+pymysql://` scheme.
- [ ] Generate independent random secrets (at least 32 characters) for `SECRET_KEY` and `JWT_SECRET_KEY`.
- [ ] Set a strong private `INVITE_CODE`; share it only with intended family members.
- [ ] Set `ENVIRONMENT=production`.
- [ ] Set `FRONTEND_URL` and `CORS_ORIGINS` to the exact deployed HTTPS frontend origin.
- [ ] Configure Cloudinary and a real SMTP provider.
- [ ] Configure coturn TURN service credentials if reliable calls across restrictive networks are required.

## 2. First-run verification

- [ ] Confirm `GET /api/health` returns HTTP 200 and `database: connected`.
- [ ] Register two test accounts with the invitation code.
- [ ] Verify email delivery and login.
- [ ] Test a private profile and a follow request from the second account.
- [ ] Upload, edit and delete a post; verify image storage and deletion.
- [ ] Test web and mobile image Stories, direct messages and family group membership.
- [ ] Test direct and family-group text messaging in the native mobile app.
- [ ] Test audio and video calls in two separate browsers on different networks.
- [ ] Test calling from a supported mobile browser over HTTPS; the native Expo app does not yet include calling.
- [ ] Confirm unauthorized API requests return 401 and non-members cannot read group messages.
- [ ] Create the first administrator with `cd backend && python promote_admin.py <username>` after registering the account.
- [ ] Sign in as the administrator and open `/admin`; verify report queue, status changes and account suspension controls.
- [ ] Test account block/unblock and report submission from web and mobile; restrict administrator credentials to trusted maintainers.

## 3. Data safety and operations

- [ ] Take a database-native backup before production schema changes.
- [ ] Test restoring that backup into a separate database.
- [ ] Keep Cloudinary credentials, SMTP passwords and application secrets out of Git.
- [ ] Monitor Render logs after deployment and check failed email/media operations.
- [ ] Remember that `db.create_all()` creates missing tables but does not migrate existing columns.
- [ ] Do not rely on private-profile flags to protect direct Cloudinary media URLs.

## 4. Current feature boundaries

The web app currently provides image posts, image-only 24-hour stories, text direct messages, text family groups, notifications and one-to-one browser audio/video calling. The native mobile app provides image posts, feed, profiles, notifications, direct text messages, family-group text messages and image-only Stories. It does not yet provide native calling; use the website in a supported mobile browser for one-to-one calls. Reels, live streaming, group calls, native mobile calling and recording, end-to-end encryption and native push-token registration remain unfinished. Private message attachments use short-lived signed links, not end-to-end encryption. The web admin moderation center supports report triage and account suspension for explicitly granted administrators. Account blocking and report submission are implemented, but reports require manual review.


## Push notifications (v9)
- [ ] Install the SDK-compatible `expo-notifications` and `expo-device` packages in `mobile/` with `npx expo install expo-notifications expo-device`.
- [ ] Configure an EAS project ID and the Expo notifications config plugin, then build a development/production client (push notifications are not testable in Expo Go on all platforms).
- [ ] Request notification permission on a physical iOS/Android device, obtain an Expo push token, and POST it to `/api/notifications/devices` with `expo_push_token` and `platform`.
- [ ] Call DELETE `/api/notifications/devices` on logout or when the user disables notifications.
- [ ] Verify delivery through Expo's push service and review delivery receipts; add invalid-token cleanup and retry/queue monitoring before high-volume production.


## v10 database migration
- [ ] For existing MySQL databases, apply `database/migrations/010_session_version.sql` exactly once before deploying v10.
- [ ] Confirm users can sign in again after deployment; pre-v10 JWTs are intentionally rejected.
- [ ] Verify password reset, password change, account deactivation, and administrator suspension invalidate sessions on other devices.


## v11 upgrade
- [ ] Existing MySQL installations: run `database/migrations/011_message_image_attachments.sql` once before deploying v11.
- [ ] Confirm `MAX_IMAGE_MB`, `UPLOAD_FOLDER`, and Cloudinary settings are configured for message images.
- [ ] Test direct and group image sharing with real iOS and Android devices, including denied photo-library permissions and slow networks.
- [ ] Confirm uploaded message media is served over HTTPS in production. v13 adds five-minute signed message-media links; this is not end-to-end encryption.


## Voice notes (v12)
- [ ] Confirm Cloudinary video/audio resource uploads are enabled for the configured account.
- [ ] Test browser microphone permissions and recording over the deployed HTTPS domain.
- [ ] Test WebM and MP4/M4A recordings on supported browsers; verify playback on desktop and mobile browsers.
- [ ] Test 15 MB limit and reject mismatched or malformed audio files.
- [ ] Confirm voice-note attachments are delivered only through the v13 signed message-media route; do not treat this as end-to-end encryption.
- [ ] Native mobile recording remains a separate implementation and device-test task.


### Private message attachments (v13)
- Serve the API only over HTTPS. Message attachment URLs are signed, five-minute bearer links and should not be copied into public posts or logs.
- Confirm the API's `SECRET_KEY` is a unique, random value (at least 32 characters in production); rotating it invalidates outstanding signed media links.
- Test that direct-message participants and group members can open attachment links, while expired/invalid links and legacy `/media/` paths for message attachments return 404.
- This feature is not end-to-end encryption. Cloudinary is still the configured media storage provider.
