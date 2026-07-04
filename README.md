# Meme Bot — bare-bones skeleton (Milestone 0/1)

A Discord bot that watches a private channel, catches meme-worthy messages, renders
an on-brand character reaction still, overlays the quote, and **auto-posts** it to
`#meme-wall` with a 🗑 delete / 🚫 report button.

See `../meme-bot-spec.md` for the full design. This folder is the runnable scaffold.

## What works right now

- Connects to Discord, watches the allowlisted source channel(s).
- **Reaction gate** (Stage 0 + Stage 1): promotes a message when it hits N × the
  target emoji, from an opted-in member.
- **Opt-in gate**: only the five seeded members can be memed.
- **Debounce / dedupe / caps**: no double-memes, per-user cooldown, per-hour cap.
- Renders via the **stub image backend** (a placeholder card) so the full
  pipeline runs end-to-end with no external API yet.
- Overlays the caption ourselves (`sharp`) for clean typography.
- **Auto-posts** with attribution + delete/report buttons.

Composer, LLM judge, and the real image provider are stubs/seams — that's the next
work.

## Run it

```bash
cd bot
cp .env.example .env      # fill in DISCORD_TOKEN, GUILD_ID, channel IDs
npm install
npm run dev               # or: npm run build && npm start
```

Discord setup: create a bot application, enable the **MESSAGE CONTENT** privileged
intent, and invite it with permission to read the source channel(s) and
send/attach files + use buttons in `#meme-wall`.

## Layout

| File | Role |
|---|---|
| `src/index.ts` | Gateway wiring: reaction gate → queue → render → post |
| `src/config.ts` | Env-driven config (thresholds, emoji, caps, backend) |
| `src/characters.ts` | The five-member registry (keyed on snowflake ID) |
| `src/composer.ts` | Picks character + caption + image spec (stub) |
| `src/imageBackend/` | **The third-party integration seam** (see below) |
| `src/caption.ts` | Self-overlay of the quote onto the still |
| `src/rateLimiter.ts` | Dedupe, cooldown, hourly cap |
| `src/queue.ts` | In-memory job queue for the slow render step |
| `src/publisher.ts` | Auto-post + delete/report buttons |

## Adding a real image backend (the next step)

Every provider implements one interface (`src/imageBackend/types.ts`). To add one:

1. Create `src/imageBackend/<name>.ts` implementing `ImageBackend`.
2. Register it in the `switch` in `src/imageBackend/index.ts`.
3. Set `IMAGE_BACKEND=<name>` in `.env`.

Nothing else in the bot changes. First target is **Higgsfield** (Nano Banana +
the member's canonical Element), rendering single-character stills per the R&D
rules in spec §6.
