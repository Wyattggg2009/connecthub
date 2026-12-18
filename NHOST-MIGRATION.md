# The Pack staging client

This branch leaves normal login, media and production writes on Supabase. Do not publish it as a replacement for the live site.

Open `nhost-preview.html` from a permitted GitHub Pages origin to test anonymous access denial on the eight private preview routes and the paired chat route. The page asks for no credentials. The JavaScript client can sign in only synthetic migration accounts. The private runner must independently bind the access token and pair two accounts. The browser cannot specify the sender or peer. Server access expires after a few minutes.

Use `PackNhostStaging.createClient()` once per synthetic account. The client supports status, list, send, edit, acknowledge, remove, a synthetic offer, incoming offer lookup and signout. Reads coalesce while in flight. An aborted send has an uncertain outcome. Reconcile with the list before retrying and retain the original request UUID. There is no automatic retry. Signing out clears memory and aborts in-flight work. No credentials are persisted in browser storage.

The main interface still needs a complete production gateway, approved session lifecycle, private attachments, realtime subscriptions, notification services, devices, recovery and feature parity. Browser fixtures do not establish physical device support or TURN connectivity. See the private migration repository for current verification results.
