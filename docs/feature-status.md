# Product feature status

This document distinguishes shipped functionality from future scope so a demo or portfolio presentation does not imply unfinished modules are complete.

| Area | Status | Notes |
|---|---|---|
| Authentication and account settings | Implemented | Registration, login, logout, email verification/recovery, account changes, deactivate/delete |
| Family-only registration | Implemented | Optional shared invitation code; required by production startup configuration |
| Profiles and privacy controls | Implemented | Public/private profiles and follow requests |
| Photo posts | Implemented | Multi-image upload, caption edit/delete, profile grid |
| Feed and discovery | Implemented | Home feed, following feed, explore, search and suggestions |
| Social interactions | Implemented | Likes, comments, reposts, saves, follows and notifications |
| Audio/video calls | Implemented for web, one-to-one | WebRTC; browser permissions; STUN fallback; optional coturn TURN relay |
| Stories | Implemented for web and mobile; web supports image and video | 24-hour expiry, view tracking, reactions and replies; native mobile remains image-only |
| Direct messages | Implemented for web and mobile, text-only | One-to-one conversations, polling updates and read receipts; family-circle follow gate |
| Story enhancements | Planned | Video stories, replies, reactions, highlights and scheduled expiry cleanup |
| Messaging enhancements | Planned | Image/video attachments, voice notes, message requests, message deletion/reactions and end-to-end encryption |
| Reels / short video | Web foundation implemented | Upload, playback, likes, comments, pagination and playback controls; transcoding, analytics, moderation and mobile app remain planned |
| Live streaming | Planned | Requires a streaming provider/SFU, ingest, playback distribution, moderation and operational monitoring |
| Group calls | Planned | Multi-party media routing (SFU) |
| Mobile calling | Planned | Native WebRTC integration for Expo |
| Mobile Stories and text messaging | Implemented | Native image Stories, direct messages and family-group text messages; push notifications remain planned |
| Admin/moderation | Planned | Reports, blocks, review queue and account controls |
| Call history and screen sharing | Planned | Call log, screen capture and sharing controls |

## Privacy considerations

- Protected API routes require an authenticated account.
- In production, set a long, private `INVITE_CODE` so registration is restricted to invited family members.
- Private profiles control in-app visibility. Cloudinary-delivered media URLs may still be accessible if someone obtains and shares the URL; do not treat the current media delivery model as equivalent to end-to-end private storage.
- WebRTC audio/video is peer-to-peer where network conditions permit. TURN relays may be used when direct connectivity is not possible; TURN credentials are generated short-lived from the server-side shared secret.

## Family group messaging (web)

- [x] Create a named group with up to 30 connected family members.
- [x] List groups for the authenticated member.
- [x] Read and send private group messages.
- [x] Enforce group membership on group read/send endpoints.
- [ ] Add member management, leave group, and group owner transfer.
- [ ] Add message deletion, attachments, reactions, and group read receipts.
- [x] Integrate family group conversations into the mobile app.
- [ ] Add push notifications for new messages and calls.

## v7 update — family safety

- Account block/unblock: available from web and native mobile profile screens; API also exposes a list of blocked accounts.
- Account reporting: available from web and native mobile profile screens. Reports are persisted as open cases for manual review.
- Blocking removes both directions of the follow relationship, clears mutual notifications, hides profiles/content/search results, prevents direct messages and one-to-one calls, and ends any active call between the two accounts.
- Existing family group membership is not automatically changed by a block. An administrator review dashboard and automated moderation actions are not included.


## v9 — Push notifications
- Backend Expo token registry and best-effort push delivery are implemented.
- Mobile permission/token acquisition and notification response routing are not yet integrated; push should be considered a backend foundation, not an end-to-end mobile feature.
- Automated API integration tests were added but require the backend dependencies listed in `backend/requirements.txt`.


## v19 group administration
- Group owners can rename a group, add connected family members, remove non-owner members, and transfer ownership to another existing member on the website.
- A group owner must transfer ownership before leaving; the self-service leave and group deletion workflows are not yet implemented.
- Native mobile group administration remains future work.


## v20 verified scope additions (API-level)
- Story reactions and replies with private-profile/expiry checks.
- Reel view analytics (one view per signed-in account) and content reporting.
- Admin content-report queue endpoints and audit-log read endpoint.
- This does not complete video Stories, livestreaming, native group calls, native mobile Reels, or native push registration.

## v21 checkpoint

- Web Stories: image and MP4/WebM video uploads; 24-hour expiry, reactions and replies remain available. Existing MySQL databases require migration `013_story_video_media.sql`.
- Video processing: not implemented; source files are stored and played without transcoding or adaptive streaming.
- Native mobile Stories: still image-only; video playback/upload is not yet integrated.
