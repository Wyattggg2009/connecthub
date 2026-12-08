# Project Velocity — development candidate

Source branch: project-velocity. Production is not changed by this branch.
- Realtime INSERT remains immediate; history snapshots catch edits, deletions and missed events every 20s visible/60s hidden when connected; 3.5s visible/10s hidden fallback. Resume/reconnect triggers catch-up. Account access check cadence unchanged; call signaling remains independent at the existing fallback speed.
- Contact/profile refresh reduced; notification inbox retains fallback, presence, manual refresh and push.
- Community/privacy demos load on demand, not at startup. Core legacy media modules remain eager due to shared rendering and cleanup dependencies; further splitting requires browser coverage.
- Auto Lite on Chromebook and constrained mobile; manual override unchanged.
- Developer dashboard shows navigation and connection information plus existing RPC RTT and database connection stats. No new telemetry.
- Applied additive database indexes on recipient/created_at/id, sender/created_at/id, and reply_to, with no RLS changes. Migration velocity_message_lookup_indexes.
- No measured speedup claim until before/after production samples and device tests. Do not merge until browser/notification/call verification. Revert this commit if needed; DB indexes are independent.
