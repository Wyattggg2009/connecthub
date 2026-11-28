# The Pack Reach 40 — FREE notification setup

This update keeps the existing accounts, messages, browser push, ntfy and optional Resend email integration. It adds outbound email via Google Apps Script (no purchased domain), optional private Telegram bot alerts, and generic additional email categories. Both require one-time provider setup. Telegram is not native carrier SMS. No user is enrolled automatically, and no paid broadcasts are enabled.

## A. Free Gmail email (Chromebook/browser only)

Use a Gmail account you control, preferably a dedicated account for The Pack. Google currently documents 100 recipients/day for consumer Apps Script accounts; this relay checks remaining quota and caps its own unique mail attempts at 80 per rolling 24 hours. Other scripts may consume the same quota. There is no unlimited-delivery promise.

1. Open https://script.google.com/ and create a New project.
2. Open https://github.com/Wyattggg2009/connecthub/blob/main/pack-gmail-relay.gs and copy its full source into Code.gs. Replace the starter code. Save the project as The Pack Mail Relay.
3. Choose setupRelay in the function dropdown and click Run. Authorize the requested MailApp permission in your own Google account. This does not send an email. Review the code and authorization prompt; never approve an unexpected permission.
4. Open Project Settings (gear) > Script Properties. The script creates PACK_RELAY_SECRET automatically. Keep the 64-character value private.
5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone (not just Google accounts). This is required for the server-to-server request; the relay rejects unsigned mail requests. Deploy, then copy the /exec URL. Do not share your relay secret.
6. Open https://supabase.com/dashboard/project/fcefqdjjhmkwmavtrbop/functions/secrets and add these exact names:
   - PACK_MAIL_PROVIDER = gmail
   - PACK_GMAIL_RELAY_URL = the deployed script.google.com/macros/s/.../exec URL
   - PACK_GMAIL_RELAY_SECRET = the value from Script Properties
   Keep both values in the dashboard, not in GitHub, messages or screenshots.
7. Sign into The Pack in the standard browser at https://wyattggg2009.github.io/connecthub/email.html and select Test provider connection (administrator only). A successful status call shows remaining Google quota; no email is sent by this check.
8. Each member enters their own email address, presses Send verification code, pastes the code from their inbox, and saves enabled preferences. Direct message delivery is queued approximately every minute; send a normal unread message from another account to verify actual delivery. Check spam.
9. Optional: open https://wyattggg2009.github.io/connecthub/reach.html, enable additional email, choose categories, set quiet hours if wanted, save and press Test additional email. Check delivery history and your inbox.

Gmail supports outgoing alerts only in this implementation. Existing Resend signed reply-by-email remains available if the administrator chooses Resend and configures it as described in EMAIL-SETUP.md. Do not enable Gmail expecting that replying to the sender's inbox will send a Pack chat message.

## B. Free Telegram phone alerts

1. Install Telegram on your phone (or open its web client). Open the official @BotFather at https://t.me/BotFather and use /newbot. Give it a display name and a unique username ending in bot. Copy the token privately.
2. Use a password manager to generate a random 64-character alphanumeric webhook secret. This secret is separate from the bot token and the Gmail relay secret.
3. Add these Supabase Edge Function secrets at the same dashboard:
   - PACK_TELEGRAM_BOT_TOKEN = BotFather token
   - PACK_TELEGRAM_BOT_USERNAME = bot username, without @
   - PACK_TELEGRAM_WEBHOOK_SECRET = random alphanumeric secret (32–256 characters)
4. Sign in as a Pack administrator at https://wyattggg2009.github.io/connecthub/reach.html and choose Register Telegram webhook. It checks the username against the token and registers the signed HTTPS webhook. Do not enable paid broadcasts.
5. Each member signs in to their own Pack account, selects Connect my Telegram, then opens the one-time pairing link on their own Telegram account and presses Start. Do not forward or share this link. It expires in 10 minutes.
6. Return to Pack Reach, Refresh connection, enable Telegram alerts, choose categories and save. Select Test Telegram and check the actual Telegram notification. Allow notifications for Telegram in phone settings.
7. Disconnect using the Pack setting or /stop in the bot. No reply-to-chat feature is included in this release.

## C. Categories and limits

Telegram supports direct messages, groups, incoming calls, possible missed calls, feed surprises, reminders (15 minutes before due), admin announcements and new sign-in sessions. Additional email supports the same categories except direct messages, which use the existing direct email settings. Generic alerts omit private message bodies, sender names and locations. Direct email optionally includes previews; external providers may retain email or Telegram messages. All channels require account opt-in. Quiet hours/snooze apply to the new channels, not existing direct email or web push; tests and login alerts bypass them. Read, silent, disappearing and deleted direct messages are skipped, muted group messages are skipped, and additional channels respect Do Not Disturb.

New queues cap 30 jobs per account/channel per rolling day, 60 additional email and 150 Telegram jobs across the project per rolling day. Direct email retains its separate 30/account/day queue limit. All Gmail mail shares the 80-attempt relay cap. Jobs are deduplicated, expire after five minutes, and histories are purged after 14 days. Provider acceptance is not a device delivery/read receipt. Incoming call alerts are best effort; if late, the call may already have ended. A possible missed call is detected by the scheduled worker. No SMS is included; actual carrier SMS would require a supported carrier gateway or an existing Android/SIM gateway with appropriate permissions and plan.

## Verification

Database rollback tests verified account-scoped settings, Telegram pair/replay rejection, enqueue/claim/delivery/history, unlink and authenticated-role access. Actual mail and Telegram delivery cannot be tested until the administrator authorizes Gmail or configures a bot. GitHub Pages publishing also needs to be checked. Never send or store keys in a public repository.
