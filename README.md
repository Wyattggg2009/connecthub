# The Pack — Project Genesis 2.0 (development preview)

**Built for Everyone. Connected Anywhere.**

This branch is not deployed or release-approved. The build identifier is in `pack-boot.js`. See [development history](GENESIS-2.0.md), [release gates](GENESIS-RELEASE-GATE.md), [device checks](GENESIS-DEVICE-TESTS.md), [recovery](GENESIS-RECOVERY.md), and [administrator handoff](GENESIS-HANDOFF.md).

Communities and extended privacy fields remain simulated previews until hosted integration is verified. No production data changes or deployments are authorized.

---

## Historical repository documentation (not live status)

# The Pack — Project Horizon 1.52 (development preview)

**Built for Everyone. Connected Anywhere.**

Browser-based messaging, voice and video calls, groups and applications designed with everyday hardware in mind. The moon/wolf logo remains part of the brand; the default interface is professional and neutral.

This branch is a development preview, not a deployed or fully verified release. See [Horizon development notes](HORIZON-1.52.md). The live sites remain on their existing release. No user data or database schema has been changed.

[Official website](https://thepack-app.github.io/) · [Original website](https://wyattggg2009.github.io/connecthub/)

## Previous release documentation (historical; not live status)

The original repository and hosting URL remain unchanged to preserve existing installations.

## Current release

| Release | Status |
| --- | --- |
| 1.51 — Project Aurora | Current administrator preview |
| 1.50 — Friends & Accounts | Previous generation-one release |
| 2.0 | Planned major generation |

[Open The Pack](https://wyattggg2009.github.io/connecthub/) · [Administrator maintenance center](https://wyattggg2009.github.io/connecthub/admin.html#auroraAdminControl)

Maintenance remains enabled until the administrator explicitly reopens access. Existing accounts and conversations are preserved. Aurora includes the coordinated graphite-and-emerald dashboard with an optional neutral light theme, searchable launcher, per-device theme controls, mobile navigation, console tiles and initial group/call/private-area styling. Further redesign and physical-device testing remain outstanding.

**1.51 — Project Aurora (administrator preview; maintenance locked).** The release string is centralized in `pack-boot.js`. Startup shows the verified display name, best-effort device/browser information, and installed-web-app status. Device detection stays local; no telemetry is sent.

Notification worker column grants, notification routing and diagnostics, unique answer guard, call device selection and connection metrics are included in this release. WebRTC still uses STUN without a TURN relay.

Background read aloud is best effort while a page remains active. Rich notification previews are selected per device; private avatar links expire and disappearing message text is not included.

Custom chat wallpapers are stored locally per account and conversation. Pack Music shares official Spotify song and Jam invitations in private messages; playback and synchronization are handled by Spotify, not by The Pack.

Pack Radio uses the official iHeartRadio live station widget. Private two-person rooms share a station selection, not an audio stream. Playback, ads, and live delays are controlled by the provider.

Desktop layout uses a three-pane messaging workspace, collapsible group settings, wide-screen Den and admin navigation, and keyboard shortcuts. Mobile navigation is retained.

Pack World: private two-person 3D rooms with persistent decoration, movement, optional distance-gated WebRTC voice, shared pixel art, tic-tac-toe, pet activities and couple questions. The Fun Hub has device-local arcade games, a card creator and a celebration planner. Feed surprises notify via the existing push service at publication time; older surprises are not retroactively sent. WebGL, device audio and real two-device performance require testing.

Fixing Bella: notification preparation separates browser permission from subscription, with a repair flow, local display test, subscription serialization fallback, bounded worker/key requests and stage-specific diagnostic errors. Samsung Internet installed-app delivery requires device testing. The installed app identity and existing push endpoint keys are unchanged.

Optional verified email notifications and reply-by-email for direct messages. See EMAIL-SETUP.md for provider credentials, domain and webhook setup. No email delivery until configured and opted in.

Steady Connection adds caller-led ICE restart signaling, bounded recovery attempts, independent call event polling, adaptive video bitrate, device replacement guards and a manual reconnect button. Both devices need this release for recovery. Calls still use STUN only; restrictive networks may need TURN. Physical device tests remain necessary.

### 1.51 — Appearance repair and Chromebook ambient mode
A shared surface stylesheet unifies the application pages; original game-board colors and special private-room styling are retained. The default is graphite and emerald, with neutral light available through Theme studio. Account-specific saved preferences remain device-local. The administrator on ChromeOS gets optional ambient mode after ten minutes of inactivity (or Dim screen now), using the Screen Wake Lock API where supported. The app does not intentionally stop calls or messaging while dimmed. OS sleep, lid closure, browser suspension, battery policies and network loss can still interrupt them. This is not a security lock screen. No database changes in this patch. Browser and actual hardware tests remain necessary.

## Historical release notes

Older release numbers below are historical labels, not the current version. The former Version 50 is now 1.50; Aurora is 1.51. Version 2.0 is reserved for the next major generation.

## Version 1.33
New responsive chat UI, inbox filters, pins, nicknames, local drafts, folder names, recent previews, online strip, unified direct-message search, accent and accessibility settings, call readiness and picture-in-picture fallback, grouped notification center, admin metrics and announcements, feedback, My Pack Studio with shared events/media timeline and AES-GCM local journal. Existing modules and database data retained. Group calls, TURN relay infrastructure, E2EE chat, alternative push provider, advanced 3D/game redesigns are not implemented. Browser and two-device testing remains required. Vault, preferences and drafts are local; vault is encrypted, drafts/preferences are not. Do not lose your vault passphrase.

Silent send: ordinary direct-message composer may suppress web push, email enqueue and the updated client's in-app audio/toast. Both clients need 33; unread counts still update. Voice commands, scheduled messages and media room invitations remain normal sends.

## Version 34 — Pack Reach
Optional ntfy.sh backup alert channel: each member generates a secret random topic, subscribes in ntfy on their own device, enables categories and tests. No API key or domain; generic event types only, no names, message content, source identifiers or GPS. Public topics are capability secrets, not authenticated private topics. 35 jobs/user/24h and 180/project/24h, provider limits may apply. Cache disabled, offline delivery not guaranteed. Signed service-only worker, own-topic/history RLS; test throttle and topic revocation. Direct, group, incoming/possible missed calls, feed, optional personal/direct plan reminders, notices and sign-in sessions. Silent/disappearing/read direct messages excluded, no message replies from ntfy. Web push remains separate. Email still requires provider setup. Telegram/Discord/SMS/native call UI are not implemented. See notifications.html. No member enrolled automatically.

## Eclipse 35
Shared visual refresh, fixed two-member Our Den allowlist, mood/quiz/date/keepsake/challenge timeline, future unlock enforced by RLS, real Connect Four with invitation/turn validation, live admin phone lab, drawing attachments, custom animated emoji stickers, conversation stats, priority and keyword highlights, and account-synced ntfy quiet hours/snoozing. Phone lab uses actual same-origin session; no mobile OS simulation, camera/mic/location disabled. Existing data retained. Advanced calls, Telegram/Discord, full 3D city/vehicles and E2EE remain separate work. Quiet hours apply only to ntfy backup, not web push. User-interface testing and actual device delivery remain necessary.

## Version 36 — Game Night
Ten new saved, server-validated multiplayer games in `arena.html`: Dominion (territory conquest), Pack Estates (property economy and consensual trades), Checkers, Reversi, Gomoku, Mancala, Nim, Dots & Boxes, Hex, and Breakthrough. The two long-form games support 2–4 players; others support 2. Every accepted move persists in Supabase with a revision lock; only invited active, compatible members can read or mutate matches. All invitees must accept. The lobby supports resume, status filters, copyable private match links, move history (latest 60), and polling while visible. Existing Connect Four saves remain accessible at `connect-four.html`; tic-tac-toe stays in Den. Dominion and Pack Estates are original streamlined games, not official commercial adaptations. Both finish by round 30 or earlier victory; property credits have no monetary value. No automatic move reminders, chess, matchmaking, bots, or native offline sync. Actual phone/browser gameplay remains to be tested.


## Version 37 — Bella’s Bunny Kingdom
Open `bunny-kingdom.html` from Chats or Pack Arena. Free spins (12 per UTC day), three reward tiers, 15 village upgrades and saved account progress. No bets, purchases, transferable value or cash prizes. Server-generated spin results; duplicate request IDs are idempotent. Our Den members can explicitly opt into sharing their latest 100 game actions and progress with their existing partner. Sharing is off by default and can be revoked. Database tests used rolled-back transactions; no player test data was retained. Real browser sign-in and two-device tests remain necessary.

## Version 38 preparation — console compatibility
Open `console-check.html` directly on PS4 to check JavaScript syntax and browser capabilities. The report is local only. This is a diagnostic, not a PS4 compatibility release; actual hardware testing and feature-specific fallbacks are still required.


## Bunny Kingdom 37.5 — Moonlight Adventure
The existing game now has ten villages, five five-level buildings per village, 24 milestone cards across four sets, three companions with shared XP and bonus coins, shield defenses against NPCs, clue-based treasure digs, daily quests and free partner gifts. Existing account saves are retained; the new server endpoint is authenticated and preserves request idempotency. No wagers, paid currency, real-world prizes or attacks on real players. Both Our Den partners must enable game sharing for gift sending. Game-only history remains revocable. Database tests used rolled-back transactions, and actual browser/device tests remain outstanding. Version 38 is still reserved for console compatibility.


## Version 38 — Console Edition
- `index.html` detects PlayStation 4/5 user agents before loading the modern client and redirects to `console.html`. `?desktop=1` opts out. No device telemetry.
- The standalone console client uses ES5-style JavaScript and XMLHttpRequest with authenticated Supabase REST and separate tab-session storage, not the modern Supabase JS SDK. Five-second foreground polling, direct/group text, quick replies, saved messages, signed attachments, direct unread alerts and recent calls.
- Bunny Kingdom uses the existing adventure RPC and cloud saves. Arena has basic controls for all ten existing games, with property trade negotiation still delegated to the standard edition. Pack World supports existing rooms, 2D positions, decoration display and shared pet status; full construction and activities remain on the standard edition. Our Den provides a read-only notes view. Entertainment opens providers and existing watch/radio rooms; synchronized playback control remains on the standard edition.
- Calling is experimental and only available if modern WebRTC and media access are exposed. Microphone/camera test buttons explicitly request and release hardware. Phone handoff displays a link containing the selected contact ID (no credentials); the phone must sign in and start its own call. Sony Party is separate. No claim of native PlayStation Party control, TURN relay or guaranteed PS4 WebRTC.
- TV pointer and keyboard arrow focus, large-text and compact safe-area layouts; Sony-reserved buttons cannot be guaranteed. Browser diagnostics remain available.
- Verified JavaScript syntax, mocked PS4/PS5 redirects and desktop bypass, mocked login/direct/group sends/Bunny spin, unavailable-WebRTC fallback. Real console, physical calling, GitHub Pages deployment and playback need verification. No database schema changes for this release.


### 38.1.1 PS4 Messaging Edition
The console homepage now opens private messaging directly. Games, calls, world and entertainment are removed from this console UI only. Settings supports optional six-digit PIN unlock, encrypted refresh-token ciphertext stored locally, server-side bcrypt PIN verification, a five-failure lockout and a 30-day expiry. A password is never persisted; Lock clears the in-memory session; Sign out removes the local PIN and requests server revocation. Use on a trusted device only. The standard edition remains unchanged. Includes local SVG emoji artwork for 33 common emojis, a readable fallback for others, emoji picker, drafts (in memory), search, replies, reactions, edit/delete, forward, bookmarks, silent messages, expiry options, per-contact unread badges and attachment viewing. GIF loading is on demand. Actual PS4 rendering and end-to-end auth are not yet verified; database PIN behavior and a mocked client login/chat/lock/unlock passed. No live messages were sent during testing.


### 38.2 — Companion Calls
The PS4 keeps the messaging-only UI, six-digit PIN and image emoji picker. In a private conversation it can start/stop a call on a separately authenticated computer using the same account. Open My account & tools > Chromebook Call Host on the computer, explicitly enable voice or optionally video hosting, grant media access, keep the tab awake; the opt-in lease lasts two hours. The host uses the existing WebRTC call engine; PS4 sends only commands, not media. Host commands are scoped to account/session and a per-tab host key; stop is scoped to the initiating console session and request. Host heartbeat and request expiry prevent stale queued calls. A new request never silently ends a different call. Physical test not yet performed; rollback tests verified arm/start/claim/status/stop/disarm and cross-account/session restrictions; mocked host dial/end integration passed. Pop-out video uses standard/Safari PiP with in-app fallback, optional auto-PiP, supported Media Session call actions and Audio Session play-and-record; phone OS background microphone/camera restrictions still apply. On supported browsers, the call attempts to select a labeled connected headset/headphone output and rechecks device changes; manual choice overrides automatic routing. Otherwise system audio settings control Bluetooth. No guaranteed native background calling or Bluetooth detection, no new paid hosting.


### 39.0 — Persistent Call Controller
After updating, enable Chromebook Call Host once more. Host opt-in no longer has a two-hour expiry. The server keeps it enabled until disabled, and the same signed-in Chromebook browser saves the per-host key and attempts to resume on reopen (Web Locks prevent competing tabs where supported). Host must remain awake/online for media; reloading the host ends its WebRTC media and cannot restore that call. PS4 reload or PIN lock does not end the Chromebook call; unlock and the global call banner reads current server state. The expandable controller includes incoming Answer/Decline, End, live state and connected timer, microphone mute, volume, and advertised output choices including automatic headset preference and system default. All commands remain authenticated and account-scoped, with host-session/key validation, request binding, command acknowledgement and opaque device slots. An offline host cannot execute media commands. Tested rollback SQL flows for persistent opt-in, incoming and outgoing request/state, output/mute command delivery and ack, remote stop, resume and disarm. Mocked host incoming publish/accept/volume/stop passed; actual hardware and deployment remain unverified. No paid services or changes to existing messages.


### 39.2 — Video Companion (experimental)
Refresh the normal site on both participants' devices and the PS4 console edition. Enable Chromebook Call Host with video permission. Start a hosted video call, then the other participant clicks **Allow partner to mirror my video** on their active call. On the Chromebook click **Enable console video** and on PS4 click **Video Companion**. Automatic mode tries receive-only WebRTC (no PS4 audio or media capture), then compressed JPEG compatibility mode (up to 320×240 around every 1.3 seconds), then low bandwidth (up to 160×120 around every 4.5 seconds). Manual modes, retry, play and an in-page fullscreen layout are available. Audio stays on the Chromebook. Mirror sharing is per call, with explicit peer consent and host enable, authentication and host/viewer keys, expiring heartbeats, end/revoke cleanup, one latest frame and scheduled expiry cleanup. Image transfer is capped at 12 MB per mirror enable and 100 MB per account per UTC month, excluding other Supabase usage and protocol overhead. This is not a recording feature; fallback frames pass through the database and normal infrastructure logs/backups may have separate retention. WebRTC may fail due to PS4 capabilities or network. All real-device video playback remains untested; SQL rollback tests covered offer/answer, frame delivery, budget accounting, low-mode switch and revocation/cross-account denial; a mocked browser verified fallback ordering. No paid services added.


### 39.3 — Contacts & Favorites
PS4 now has a global clickable contact dashboard (unread direct messages, unread group messages, recently active contacts and favorites), contact cards with status indicators, All/Favorites/Unread/Online filters, and Add/Remove favorite in a selected direct chat. The account-scoped contact RPC returns exact eligible unread counts and recent presence rather than the former 100-row limit. Online is inferred from last_seen within 90 seconds; Away and Do not disturb are included in Active now, invisible stays offline. PS4 sends its own heartbeat only while visible and not invisible. The standard site imports existing per-browser favorites once when opened after the update and syncs future changes; removals are retained as tombstones so another browser's old preferences cannot resurrect them. Direct chats are not auto-opened on first sign-in, preventing unread counts from immediately disappearing. Group counts use membership last_read_at or joined_at and fix the null read marker case. Database rollback tests passed for set/list/removal/import, signed-in RPC access and restricted unauthenticated/private table access; mocked contact list verified counts, ordering and filters. Physical PS4 and GitHub Pages deployment not verified. Existing accounts, messages, PIN and call/video companion remain intact.


### 39.4 — Remote Microphone Control
Open the PS4 call banner during a hosted call and choose Microphone input, then Apply microphone. The list contains audio inputs the Chromebook browser exposes; the host uses the existing audio-track replacement routine and preserves the old track's mute state. Input and output are independent. Device keys are opaque and validated against the host's advertised list, with account/session and active-call authorization. System default and USB/Bluetooth/built-in inputs are available where supported by the browser. Database rollback and mock dispatch tests passed, but actual PS4, Bluetooth and WebRTC hardware switching have not been verified. Refresh both devices after deployment.


### 40.0 — Pack Reach Notifications
Added optional Gmail Apps Script relay (outbound only, no custom domain), Telegram alerts via one-time private pairing, additional generic email categories, quiet hours/snooze, tests and delivery history. Existing Resend direct email/reply integration, ntfy and web push retained. One-time provider credentials/authorization required; actual delivery remains unverified. No native SMS, no paid broadcasts or auto-enrollment. See FREE-NOTIFICATIONS.md.


### 40.1 — Background Audio Recovery
Call capture now requests the supported AudioSession `play-and-record` mode before opening the microphone, restores the prior mode after ending, avoids competing read-aloud and message audio during calls, and monitors mic mute/unmute/ended and audio interruptions. If the browser actually suspends capture, recovery only tries replacing the existing audio track after the user returns to the visible call and the system audio interruption ends; manual Restore microphone is available and never unmutes an intentionally muted mic. Optional per-call Keep screen awake uses the standard Screen Wake Lock API, prevents automatic timeout only while visible where supported, and releases on hide/hangup. It does not bypass manual screen locking, OS restrictions or microphone permission. Actual phone background audio is not guaranteed; a fully powered-off phone cannot call. Page navigation still stops capture. Mocked tests passed for early audio mode, foreground repair, hidden/intentional-mute/system-interruption guards and wake-lock cleanup; real-device lock-screen audio and GitHub Pages deployment not verified. No new database or paid services.


### 40.2 — Console Command Center
Dedicated call signaling runs on realtime call events plus a 1.8-second fallback check independently of chat loading. Host and console call-state polling now run every 1.5 seconds (previously 3), console contact/message polling every 3 seconds (previously 5), and hosted dialing no longer waits for chat history. ICE gathering retains its full timeout for difficult networks. Updated TV-friendly UI, optional 30-day trusted console auto-login with explicit warning (browser stores a refresh credential; anyone with access can use the account), Lock/sign out clear the trusted credential, PIN remains available. Video Companion automatically opens when a connected video call has valid consent and the host is enabled. On the sending device, Conversation details or in-call Remember permission for this contact allows future accepted video calls to grant the existing per-call permission automatically; off/revoke removes that local setting and revokes the active grant, retrying after network interruptions. Existing camera permission and call acceptance still required. Closing viewer suppresses auto-open for the call. Auto host and auto viewer can be disabled. Existing video-only modes and image caps retained. No new database or paid services. Syntax, mocked saved consent/revocation, auto-viewer close, trusted session and markup checks passed. Actual call latency, Samsung permissions, PS4 playback and Pages deployment not verified. Native locked-screen microphone restrictions remain unchanged.


### 41.0 — Reliability & Notifications (first mega-update milestone)
The existing `connecthub-push` Edge Function now reports expired/rate-limited/rejected test subscriptions, returns an authenticated display receipt for tests, respects silent direct messages, avoids exposing disappearing message bodies in previews, and includes call origin in opt-in rich call alerts. Notification Center distinguishes provider acceptance from a service-worker display confirmation, and retains repair/local tests. `pack-call-stability.js` adds local WebRTC RTT, outbound capacity, audio/video loss and microphone state, and remembers explicitly selected mic/camera per browser/account with default fallback on missing devices. PS4 adds generic unread-count banners and recent calls with quick redial through the existing Chromebook host. Existing adaptive quality, restart, Lion's Den, games, messaging, voice commands and opt-in notification providers remain unchanged. No new paid services. At audit time the last seven days had 308 push display-receipt rows and 290 confirmations, with 16 failed push jobs; email and Telegram have no enabled/verified users. These aggregate statistics do not prove delivery on Bella's device. Mock receipt and device fallback tests and JavaScript syntax checks passed; real Samsung/PS4 testing and Pages deployment not verified. Gmail and Telegram still need provider setup and opt-in. See FREE-NOTIFICATIONS.md.

### Remaining mega-update roadmap
Native Android WebRTC call engine with user-initiated foreground microphone service and visible notification; secure call handoff; richer PS4 controller mappings, themes and voice-to-text; Lion's Den private shared features; scheduled/offline messages, interactive messaging, shared drawing/music and verified E2EE; richer voice assistant; advanced multiplayer and 3D improvements. These are not marked implemented by 41.0. Do not ship a WebView wrapper as a claimed locked-screen microphone fix. Real device acceptance tests are required before changing live calling architecture.


### 1.49 — Experimental group voice/video calls
Open Group messages, select an existing group, then Group voice or Group video. Members see Join group call in the selected group. Up to four active group members, explicit media permission and confirmation, mute/camera/leave controls, peer-to-peer WebRTC with existing STUN configuration. Member-only room/participant/signaling RPC, session-bound join ID, private tables and automatic stale cleanup. Existing administrator-hidden pairs cannot join the same call. Call state appears on the open group page; background incoming group-call notifications, PS4 group media hosting, native Android group calling, call transfer and real-device connectivity are not implemented/tested. Some network pairs require TURN; no paid TURN or conferencing service was added. Rollback tests passed for join, offer delivery and leave, and JS syntax checked.

### 1.50 — Friends & Accounts
Home page Create your own account: username (3–24 letters/digits/underscores), display name, password (12–72 UTF-8 bytes), confirmation. No email address required; the signup service creates member accounts and automatically activates them after the profile is saved, with a global 12-attempt/24-hour registration cap. Administrators can still suspend or restore accounts. Registration remains disabled during maintenance and has no CAPTCHA or self-service password recovery. Existing accounts stay unchanged. New accounts are not added to Our Den.
Friends & requests on standard and console sites: exact username request; recipient accepts/declines; remove/cancel. Direct profile visibility, calls, messages and existing pair-dependent features require accepted friendship; administrator account directory lists all accounts, but admin direct chat also requires accepted friendship. Eleven pre-existing contact pairs from prior messages/calls and the private bond membership were retained (unless administrator-blocked); no all-to-all backfill. History is not deleted when a friendship is removed, but becomes inaccessible until reconnected. Existing groups remain membership-scoped, so group members may see shared group activity and joined call names without becoming direct contacts. Some older group notification/ancillary features depend on friendship and may not alert non-friend group members. Admin block removal no longer creates a friendship.
Database rollback tests passed for request, accept, removal, unrelated-profile RLS with authenticated role, administrator-only directory and group-call signaling. New signup function deployed but no real test user created. GitHub Pages propagation and actual PS4/phone calls are not verified. Earlier features retained; the remaining roadmap is not completed simply by renumbering the release. No new paid service.


### 1.50 maintenance — 2.0 community consultation and contact hotfix
Admin > Community survey opens survey-admin.html. Choose active accounts or all active accounts and confirm; no invitations are sent automatically. Members see an in-app banner on standard and PS4 editions, plus best-effort browser push for registered devices. The survey has five required questions (topic, conditional detail, device, priority, satisfaction) and one optional suggestion; one response per invited account, named responses visible only to admins. Admin dashboard shows invitation/response status, counts and JSON export. Existing friends/messages preserved. Fixed ambiguous PL/pgSQL friend50 row variable and contact dashboard favorite alias. Rollback database tests and mock branching test passed; no real invitations, phone delivery or Pages publication verified. This is planning for 2.0, not the major release.


### 1.50 maintenance — Default administrator contact
Wyatt's existing administrator account is the default contact for all active accounts. Existing missing links were backfilled; new approved accounts receive an accepted contact automatically. Explicit removed/declined relationships and administrator blocks are respected. Other member friendships still require mutual acceptance. This does not alter message access or existing media/location consent controls.

### 1.51 — Maintenance notices and Chromebook tools
The maintenance center now lets the owner select active member accounts for browser-push outage and reopening alerts. Selection is saved server-side and snapshotted on lock; reopening alerts the same still-active accounts. No recipients selected by default, no retroactive alert for the current reopening. The signed push dispatcher can process only maintenance-down jobs while locked; stale cycle alerts are suppressed. Registered browser devices and provider delivery are required. The Chromebook Tools and My account & tools shortcuts now open a wider categorized/searchable launcher rather than cramped nested rail content. Existing feature IDs and account controls are retained. Physical Chromebook and push delivery testing remain necessary.

### 1.51 — Targeted announcements
Admin announcements support selected active accounts or all active accounts at publication, inbox notices and optional browser push. The recipient snapshot is private; database policy prevents non-recipients reading new notices. Historical notices are unchanged. Push respects rich preview and busy preferences, requires registered devices and is not guaranteed.

### 1.51 — Isolated Phone Lab
Phone Lab opens the signed-out responsive app in an independent temporary auth store with account switching using normal credentials. The administrator's main session stays separate. Device push setup, camera, microphone and location are unavailable in the preview. Preview actions use real account data. Reloading the lab discards the temporary login. Physical browser testing is still needed.

### 1.51 — Moon Wolf branding
Approved blue howling wolf and crescent emblem is used for the common SVG logo and 180/192/512 PNG icons. Shared UI defaults to midnight blue, electric blue and ice silver; existing custom accents are preserved except prior default emerald/indigo values. Existing PWA identity, scope, notifications and account data are unchanged. Private Den/game-specific art and meaningful call/status colors are retained. Installed icon refresh is browser/OS-dependent.
