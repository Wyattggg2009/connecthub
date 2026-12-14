# Opposite bot
An optional owner control in the existing bonded direct chat. Old Nuhu/Yayu controls keep their own preferences. The new bot begins off and is not backfilled.

- One reply with an `[Auto-reply]` label; existing message and auto-reply limits and a shared five-second cooldown still apply.
- Whole short messages only. Case, end punctuation, common spellings, and safely recognized typos are handled. WordNet matches are exact; conflicting antonyms are skipped. Private message text does not leave the existing Pack backend.
- Up to 20 exact custom rules. An empty response means no reply. A standalone `stop` or `stop bot` from either person switches this bot off without deleting rules.
- Princeton University WordNet 3.0 source: https://wordnet.princeton.edu/. License: `licenses/wordnet-3.0.txt`. Seed files retain direct lexical antonyms; they do not include definitions or the underlying full thesaurus.
- Rollback: drop the `pack_opposite_reply` trigger from `public.ch_messages`, then revert the UI. This leaves saved settings and the separate legacy bot untouched. Reapply only after checking the setting scope.

## Private shortcuts
In the supported chat, `/bot start`, `/bot stop`, `/bot add trigger => reply`, `/bot skip trigger`, `/bot remove trigger`, and `/bot rules` run from the composer. They are not chat messages, even when a command fails. No existing messages are deleted.
