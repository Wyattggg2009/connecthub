# Project Velocity — development candidate

Source branch: project-velocity. Production is not changed by this branch.
- Realtime INSERT remains immediate; history snapshots catch edits, deletions and missed events every 20s visible/60s hidden when connected; 3.5s visible/10s hidden fallback. Resume/reconnect triggers catch-up. Account access check cadence unchanged; call signaling remains independent at the existing fallback speed.
- Contact/profile refresh reduced; notification inbox retains fallback, presence, manual refresh and push.
- Community/privacy demos load on demand, not at startup. Core legacy media modules remain eager due to shared rendering and cleanup dependencies; further splitting requires browser coverage.
- Auto Lite on Chromebook and constrained mobile; manual override unchanged.
- Developer dashboard shows navigation and connection information plus existing RPC RTT and database connection stats. No new telemetry.
- Applied additive database indexes on recipient/created_at/id, sender/created_at/id, and reply_to, with no RLS changes. Migration velocity_message_lookup_indexes.
- No measured speedup claim until before/after production samples and device tests. Do not merge until browser/notification/call verification. Revert this commit if needed; DB indexes are independent.

## Rate protection (live database; dashboard candidate)
Migrations: velocity_rate_protection and velocity_rate_owner_controls. Fixed per-account minute/second windows: messages 30/5 (shared direct/group), calls 5/2, friend requests 10/2, profile changes 10/2, typing 30/2, auto reply 10/1. Existing message hour/day and friend daily safeguards remain (message hourly 600, friend daily 15); existing Yayu cooldown remains. Server rejects excessive writes with PT429; failed transactions do not persist counters. Server logs record rejected feature names, not message content. Rule table and counters are private with RLS; dashboard RPC requires designated owner and current valid session. Admin settings are global and bounded. Active calls, call events, push delivery, presence, and reads are not rate-limited by this migration. Auth, uploads and general API throttling require separate safeguards. No progressive account restrictions or per-user override yet. Dashboard frontend is not deployed. Database tests verified minute rejection with rolled-back counters and access grants; no live messages were generated.
