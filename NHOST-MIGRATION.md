# Nhost migration — frontend staging
Production remains on Supabase. Do not merge or deploy this branch until the migration owner approves cutover.
 
## Current implementation
- Anonymous endpoint preview: nhost-preview.html.
- Isolated synthetic-account auth transport: nhost-staging-auth.js. No persistent token storage, admin secret, or production login wiring.
- Existing username login maps to username@connecthub.example.com in app.js. Do not change this mapping without checking migrated accounts.
 
## Required before integration
1. Verify synthetic JWT signature handling through Hasura and deny cross-account access. Confirm refresh/logout behavior.
2. Restore maintenance, account approval, friend visibility, archive and expiry checks before exposing messaging. The existing app calls pack_aurora_status and pack_friend50.
3. Define GraphQL permissions and explicit RPC replacements; Supabase .from(), .rpc(), .channel() and storage APIs are not interchangeable with Nhost.
4. Implement messaging and call signaling against approved APIs; test realtime reconnect and device compatibility.
5. Restore private attachment ownership/access, notification workers and scheduled jobs.
6. Test staging with synthetic accounts, final sync, rollback plan and explicit cutover approval.
 
No existing account should be enabled for this preview. Do not commit tokens, database backups, credentials or private records.
