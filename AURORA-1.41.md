# Project Aurora — 1.51 administrator preview checkpoint

## Branches and access
- main is the intended 1.51 administrator preview deployment after the approved merge.
- aurora-1.41 is the historical development branch name; the release is 1.51. Member reopening remains a separate explicit administrator action.
- The Supabase maintenance flag is locked. Account approval status and existing records were not changed.
- The existing administrator account is the only admitted application account. A public status endpoint is available without authentication.
- Administrative recovery: sign in on the homepage, visit admin.html, Maintenance center. Reopening requires deliberately typing REOPEN PACK and enables the version actually deployed. Do not reopen until the release is reviewed and published.

## Implemented development work
- Shared light gray/white foundation, slate accent, rounded messages, simple login.
- Personalized dashboard, searchable grouped launcher, pin/hide/reorder, light/dark and accent/roundness/text-size controls. Preferences are per account on that browser; not synced.
- Mobile home navigation, console TV-safe tiles, group chat visual foundation, call window and Lion's Den styling, admin navigation.
- Existing IDs, account authorization, call signaling, message history, survey and private area remain connected to the existing logic.

## Validation
- Database rollback tests: ordinary members denied profile/message/storage reads and protected Data API requests; administrator admitted; anonymous status and service-role status work; ordinary member cannot unlock and incorrect administrator confirmation is refused.
- Restrictive maintenance policies on 46 tables, request pre-hook and existing active-account helper; registration and notification edge handlers also gated.
- Modified JavaScript parses, no duplicated IDs in index/console/admin, original IDs retained. Mocked dashboard, launcher, local theme persistence and isolation pass.
- No live browser render, signed-in device test, full WebRTC call, actual PS4 hardware test or GitHub Pages deployment verification yet.
- Previously established peer-to-peer calls, already downloaded content and previously signed media URLs cannot be retroactively revoked by a database gate. Native apps, remaining standalone page redesigns, theme synchronization, controller input mapping, full notification redesign and new private-room features remain to be implemented and validated. Background delivery workers pause during maintenance; time-limited alerts may expire, and ordinary existing retention/expiry rules still apply.
