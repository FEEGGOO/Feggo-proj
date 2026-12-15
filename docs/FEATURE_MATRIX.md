# FEGGO PROJ feature matrix

This matrix describes the implementation in this repository. It is intentionally conservative: a feature is not marked complete merely because an API or placeholder exists.

| Capability | Website | Native mobile app | Notes |
|---|---|---|---|
| Registration, login, password recovery | Yes | Yes | Email delivery requires SMTP configuration. |
| Profiles, follow graph, private accounts | Yes | Yes | Includes follow requests for private profiles. |
| Photo posts, feed, likes, comments, reposts, saved posts | Yes | Yes | Multi-image posts supported by the API. |
| Explore and search | Yes | Yes | Search results depend on account visibility rules. |
| Notifications | Yes | Yes | Backend Expo token registration and best-effort delivery exist; native permission/token lifecycle and device validation remain incomplete. |
| Stories | Image + text replies/reactions API | Image-only | 24-hour expiry, view tracking, owner deletion, story reactions and replies are supported by the API. Story highlights and video stories are not yet complete. |
| Direct messages | Text, photos, voice notes | Text, photos; voice-note playback | Polling-based refresh; no end-to-end encryption. Web supports microphone recording; mobile in-app recording is pending. |
| Family group messages | Text, photos, voice notes | Text, photos; voice-note playback | Group creation is limited to connected family accounts. Mobile in-app voice recording is pending. |
| One-to-one voice calls | WebRTC | Not native | Use the website in a supported mobile browser over HTTPS. |
| One-to-one video calls | WebRTC | Not native | TURN is needed for reliable connectivity on restrictive networks. |
| Call history | API | Not surfaced in app | API exposes recent calls to participants only. |
| Reels / short video | Yes | No | Web upload/playback, likes, comments, owner deletion, autoplay/visibility pause, looping, mute, pagination, per-account view analytics and content reporting. Transcoding and native mobile UI remain future work. |
| Livestreaming | No | No | Not implemented; requires a managed ingest/transcoding/distribution service or a production streaming stack, moderation and viewer controls. |
| Group voice/video calls | No | No | Requires a multi-party media architecture (SFU recommended for scale); not implemented in this build. |
| Voice notes | Record/send/play | Play received notes | Web recording uses the browser microphone; native mobile recording is not yet implemented. |
| End-to-end encrypted messaging | No | No | Not implemented; do not describe current messages as encrypted end-to-end. |
| Account blocking and reporting | Yes | Yes | Reports are stored for administrator review; block/report controls are available. |

## Calling deployment requirements

- Serve the website over HTTPS. Browsers generally restrict camera and microphone access to secure contexts (localhost is the development exception).
- Configure a TURN server and its REST shared secret through `TURN_URLS`, `TURN_SHARED_SECRET`, and `TURN_TTL_SECONDS`. Public STUN alone does not guarantee calls through carrier-grade NATs, corporate firewalls, or symmetric NAT.
- Test with two real accounts on separate devices and separate networks, including mobile Safari and Chrome.
- The current media topology is strictly one-to-one. Do not attempt to turn it into group calling by simply adding participants to the existing `CallSession` record.

## Developer tooling added in v14

- Docker Compose local stack for MySQL, Flask API, and Vite website.
- GitHub Actions workflow for backend tests, web production build, and Expo manifest/dependency checks.
- VS Code workspace recommendations, tasks, settings, and Flask debugging configuration.
- These tools improve repeatability; they do not imply native calling, native voice recording, or push notifications are complete.

## Release verification

Before inviting family members, run the backend smoke test, build the web frontend, install the mobile app dependencies, and manually test the feature matrix on real devices. See `PRODUCTION_CHECKLIST.md` for deployment checks.


## Family safety and moderation controls (v8)
| Capability | Status | Notes |
|---|---|---|
| Block / unblock accounts | Implemented (API) | Hides each account from the other, removes follow links and blocks direct messages/calls. |
| Submit user reports | Implemented | Reports are stored as moderation cases and can be triaged by administrators. |
| Moderator dashboard / case review | Web | Admin-only API and web moderation queue; administrator grants are provisioned from the server. |
| Suspend / reactivate accounts | Admin API | Administrators can suspend or reactivate non-admin accounts. |


## v9 push notification foundation
- Backend accepts authenticated Expo push tokens per account/device and can remove them on logout or device opt-out.
- Notification creation triggers best-effort Expo push delivery for supported social activity. In-app notifications remain authoritative if push delivery is unavailable.
- Mobile Expo permission prompts, token acquisition, notification tap routing, and real-device validation are still required before enabling this for end users.


## v10 session security
- JWTs carry the account's session version and are rejected if the account is inactive or its version has changed.
- Administrator suspension/reactivation, account deactivation, password reset, and password changes invalidate earlier sessions across devices.
- Existing MySQL deployments must apply `database/migrations/010_session_version.sql` before deploying this release; all pre-v10 sessions are intentionally rejected and users must sign in again.


## v11 messaging update
- [x] Direct-message image attachments (optional text + image).
- [x] Web-recorded voice notes in direct and group chats; native app can open received audio in the device player.
- [x] Family-group image attachments (optional text + image).
- [x] Web and mobile photo selection, preview, and inline display.
- [ ] Voice-note recording/playback and native call UI remain future work.


## Short-form video (web)

- [x] Upload MP4/WebM clips up to 50 MB, with caption validation and server-side file-signature checks.
- [x] Authenticated Reels feed respects private-account visibility.
- [x] Reel likes, comments, and owner-only deletion.
- [x] Short-lived signed playback URLs; local media cannot be fetched through the legacy public media route.
- [ ] Video transcoding, adaptive bitrate streaming, view analytics, moderation pipeline, recommendation ranking, and native mobile Reels UI remain future work.


## v19 family-group management (web)
- [x] Group owners can rename their groups.
- [x] Group owners can add connected family accounts, with a 31-member total cap.
- [x] Group owners can remove non-owner members.
- [x] Group owners can transfer ownership to another current member.
- [ ] Self-service leave flow, group deletion, native mobile controls, group read receipts and message reactions remain future work.


## v20 service/API additions
- Story reactions (❤️ 😂 😮 😢 👏 🔥) and text replies, with visibility and expiry checks.
- Reel per-account view records and user reporting; administrators can review content reports.
- Administrator audit-log records for Reel creation, Reel reports and content-report decisions.
- Database tables are created by the existing `db.create_all()` startup path. Existing tables are not altered by `create_all`; these additions are new tables only.
