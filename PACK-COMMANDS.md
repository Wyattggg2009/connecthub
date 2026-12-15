# Pack Commands

## Beta testing

Only the existing Pack owner can start commands at first. In a direct chat with an accepted contact, the owner can type `/allow`, press Enter and confirm **Allow access**. The tester can use Pack Commands in any of their eligible chats. To remove access, use `/revoke` in the same direct chat and confirm **Revoke access**. Neither command posts a message. Testers cannot invite anyone. `/help` opens the command guide.

Everyone in the chat can still watch shared effects with **Play effect**, change playback settings, answer polls and respond to invitations. Viewers who type a command see a private beta notice. Blocking or losing contact with the owner suspends a grant while the contact is unavailable.

## Try the bunny first

Use Node 22 or newer. From the repository root, run these commands.

```sh
npm install --no-save --no-package-lock @electric-sql/pglite@0.6.3
node tests/pack-commands/preview.cjs
```

1. Open [Sam’s mock direct chat](http://127.0.0.1:4173/). No login is required.
2. Type `/bunny` in **Message**. Press Enter or tap **Preview**. Look at the upper edge of the text box, then beside “Yes! I brought snacks.”
3. Press Escape or tap × to dismiss. With reduced motion, expect a still card. Wait 1.3 seconds between effects.
4. For a second perspective, open [the other participant](http://127.0.0.1:4173/?as=b&dark) in another tab. Choose **Share to chat** on the first tab, then **Play effect** on the second. New shared cards can take four seconds to arrive.

Also try [a group](http://127.0.0.1:4173/groups.html), [its second member](http://127.0.0.1:4173/groups.html?as=b), [Belmont](http://127.0.0.1:4173/debate.html), or [local commands only](http://127.0.0.1:4173/?local). The local server binds to loopback. Keep it local. It uses simulated identities, actual composer markup and send functions, sample messages and an in-memory PostgreSQL database. Only command cards are synchronized in this fixture. Restart it to reset the database. Device preferences stay in that browser. The Belmont roster and authentication services are mocked separately in the native club tests.

## Controls

Type a single slash at the start of a draft. Search by name or keyword, scroll the categories, or use ↑ and ↓. Tab fills the highlighted command. Enter runs a complete command, with a private review first for cards and invitations. Tap ☆ to save favorites. Use `/commandbook` for examples, favorites and recent choices. Use `//` to send a literal leading slash. Direct `/bot` controls use the existing handler.

Effects play locally and silently. The small share action is available during the five-second scene. **Settings** in the slash menu enables automatic playback of fresh arrivals or mutes effects in just this chat. Playback defaults to manual. Muted groups remain manual. History, opening the chat and refreshing never trigger a scene. The OS reduced-motion setting and Pack’s motion switch override moving effects.

Cards require **Share to chat**. Multiplayer invitations require **Send invitation** followed by acceptance from a different participant. A group invitation goes to the first member who accepts. Games have no push alerts, stakes or rewards. In mini golf choose a stroke from 1 to 5. Overshooting leaves the difference to the hole. Lowest stroke count after three holes wins.

Choose Reply on a message, then run `/bookmark`, or tap a message in the private picker. Only loaded messages can be displayed. Device storage holds account- and chat-scoped IDs, never a bookmark copy of the message. Timers and solo puzzles are page-local. Leaving the chat clears the timer. Belmont practice sheets use the existing page-local toolkit. **Pair** opens the existing two-sided partner workflow. No invite is sent by the shortcut.

## Available commands

### Local effects with optional sharing (85)

- **Bunnies** `/bunny`, `/bunnyrain`, `/bunnygift`, `/bunnypeek`, `/bunnythief`, `/bunnyband`, `/bunnynap`, `/bunnyrace`, `/bunnyhat`, `/bunnytrail`
- **Animals** `/lion`, `/fox`, `/duck`, `/cat`, `/penguin`, `/butterfly`
- **Celebrate** `/confetti`, `/fireworks`, `/birthday`, `/highfive`, `/hearts`, `/balloons`, `/trophy`, `/gg`
- **Atmosphere** `/snow`, `/rain`, `/stars`, `/aurora`, `/meteor`, `/bubble`, `/fireflies`, `/sparkle`
- **Goofy** `/ufo`, `/portal`, `/ghost`, `/boop`, `/surprise`
- **Scenes** `/rocket`, `/monster`, `/bison`, `/dino`, `/train`, `/canoe`, `/tinydoor`
- **Styles** `/slowclap`, `/micdrop`, `/stamp`
- **Mascots** `/bunnychef`, `/bunnyastronaut`, `/bunnybuilder`, `/bunnydetective`, `/bunnyumbrella`, `/bunnypaint`, `/bunnyknock`, `/bunnyphotos`, `/bunnybook`, `/bunnysnow`
- **Critters** `/raccoon`, `/frog`, `/otter`, `/axolotl`, `/snail`, `/bee`, `/owl`, `/seal`, `/dragon`, `/chameleon`
- **Tiny worlds** `/campfire`, `/snowglobe`, `/aquarium`, `/skatepark`, `/cloudcastle`, `/moonbase`, `/volcano`, `/nightdrive`, `/island`, `/observatory`
- **Surprises** `/vending`, `/flipbook`, `/origami`, `/banner`, `/doodle`
- **Favorites** `/flower`, `/goodnight`, `/sunrise`

### Private card previews with optional sharing (38)

- **Bunnies** `/bunnydelivery`
- **Chat tools** `/roll`, `/flip`, `/choose`, `/spoiler`, `/shrug`, `/tableflip`
- **Scenes** `/paperplane`, `/treasure`, `/film`, `/pixel`, `/levelup`
- **Styles** `/postcard`, `/comic`, `/breaking`, `/compliment`, `/capsule`, `/receipt`
- **Play** `/riddle`, `/bingo`, `/drawcard`
- **Quick tools** `/countdown`, `/copycode`, `/shoutout`
- **Surprises** `/fortune`, `/gachapod`, `/ticket`, `/goldstar`, `/reveal`
- **Useful** `/agenda`, `/timestamps`, `/quote`, `/linkcard`
- **Belmont** `/evidence`, `/round`
- **Favorites** `/snackpick`, `/stargift`, `/mixcard`

### Local tools and workspace shortcuts (15)

- **Goofy** `/pet`
- **Chat tools** `/help`
- **Useful** `/timer`, `/focus`, `/bookmark`, `/commandbook`
- **Belmont** `/pfstart`, `/crossfire`, `/prepclock`, `/case`, `/flow`, `/ballot`, `/pair`
- **Favorites** `/packmascot`, `/packreplay`

### Single-player puzzles (6)

- **Puzzles** `/emojiquiz`, `/memory`, `/maze`, `/sudoku`, `/trivia`, `/cupshuffle`

### Shared votes and lists (6)

- **Chat tools** `/poll`
- **Play** `/thisorthat`
- **Quick tools** `/checklist`
- **Useful** `/plan`, `/checkin`
- **Favorites** `/moviepick`

### Invitations (11)

- **Play** `/rps`, `/tictactoe`, `/connect4`, `/guess`, `/challenge`
- **Puzzles** `/wordchain`, `/scramble`, `/minigolf`, `/cooppuzzle`
- **Belmont** `/spar`
- **Favorites** `/samepage`

## Deployment boundary

The source is **Wyattggg2009/connecthub**. The [distribution workflow](https://github.com/ThePack-app/thepack-app.github.io/blob/main/.github/workflows/pack-dual-support.yml) checks out source **main** at minutes 07, 22, 37 and 52 UTC, on manual runs and on selected mirror-main changes. It validates staged web assets, copies them into the mirror, deploys Pages and compares the live source revision. It excludes tests, scripts, docs, SQL and the Supabase directory. Merging into source main can publish the web changes at the next sync.

The web client enables sharing, votes and invitations through `window.CONNECTHUB.packCommands`. The [SQL migration](supabase/migrations/20261215152801_pack_commands.sql) installs the private tables and authenticated RPC. Apply the [owner beta migration](supabase/migrations/20261215154414_pack_commands_owner_beta.sql) after it to restrict new posts and enable private access checks. The static site’s normal configuration redirects unknown hosts to the official site. Use the mock server for local work.

To pause sharing in the web client, set the flag to false, update the config script versions on the chat pages and redeploy. For an immediate server-side pause, revoke execution of the public and internal `pack_commands(uuid,uuid,boolean,text,jsonb)` functions from `authenticated`. Turning off the flag preserves local commands for approved accounts. Revoking RPC access also prevents private command checks. Neither action deletes cards.

- A private table and authenticated RPC keep cards separate from ordinary message, bot, push and speech paths. They use the existing session check, active account, accepted contacts, pair restrictions, hidden pairs, group membership, announcement rules and official club ID. No message policies or grants change. The database applies the DM archive cutoff and existing message rate limits. The UI checks the destination and discards old requests on account or chat changes.
- The server stores shared cards and the owner’s beta grants separately. Each new command checks access without sending its draft or arguments. The visible latest page polls every four seconds for up to 40 cards from the past seven days. If the visible cards have not changed, the server returns a short acknowledgment after checking permissions. Older cards are hidden. Each new post prunes up to 100 expired rows. This is opportunistic cleanup, without a scheduled deletion guarantee. Shared cards are excluded from normal message history search, unread counters, exports, replies and notifications. Sharing is disabled while a disappearing-message setting is selected.
- Votes store one current choice per account. Game updates lock the row, check its version, enforce player seats and legal moves, and withhold hidden picks and solutions. Results of social dice and coin cards are chosen on the sender’s device. Tap-to-reveal notes are readable by chat members through the card data.
- The browser sweep constructs every scene and checks selected interactions. Real mobile keyboards, Chromebooks, device emoji coverage, service workers, session revocation and behavior under production traffic need separate verification.

## Repeat the checks

```sh
npm install --no-save --no-package-lock @electric-sql/pglite@0.6.3 playwright
npx playwright install chromium
node scripts/pack-command-rules.mjs --check
node tests/pack-commands/sql.cjs
node tests/pack-commands/browser.cjs
node tests/pack-debate-club-browser.cjs
node --test tests/genesis_messages.test.cjs tests/pack-opposite-commands-test.cjs
node tests/pack-opposite-bot-test.cjs
python3 tests/horizon_static.py
```

Set `PACK_TEST_CHROMIUM` to an installed Chromium executable when needed. Change [the registry](pack-commands/registry.mjs) and use a new migration for future SQL allowlist updates. Preserve applied migration history. The database tests use PGlite with mock account and membership helpers. The browser tests block external requests.
