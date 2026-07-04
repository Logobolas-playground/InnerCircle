# Deploying the Meme Bot to a Discord server

This bot is a single Node.js process. It runs anywhere Node 20+ runs — a VPS, a
Raspberry Pi, Fly.io/Railway, or a Docker host. Below is everything needed to
stand it up on a fresh server (yours or someone else's).

## 1. Prerequisites

- Node.js 20+ (24 LTS recommended) on the host, OR Docker.
- A Discord bot application + token.
- A Google AI Studio API key (Gemini, for images).
- An Anthropic API key (Claude Haiku, for the mood/scene composer) — optional; the
  bot falls back to a generic prompt without it.
- Somewhere to host the character reference images (e.g. a public GitHub repo).

## 2. Discord application setup

1. https://discord.com/developers/applications → **New Application** → **Bot** →
   copy the token (this is `DISCORD_TOKEN`).
2. **Bot → Privileged Gateway Intents:** enable **MESSAGE CONTENT INTENT**.
3. **Invite the bot** via **OAuth2 → URL Generator** with **both** scopes:
   `bot` and `applications.commands` (the second is required for `/meme` commands
   to appear). Bot permissions: View Channels, Send Messages, Attach Files,
   Read Message History. Open the URL and add it to the server.
4. Enable Developer Mode in Discord and copy the **Server ID** and the source /
   wall **Channel IDs**.

## 3. Character cast

- **Same cast (redeploy):** the built-in five ship in `src/characters.ts`. Nothing
  to do.
- **Different server / different people:** create a `characters.json` in the bot
  folder (see `characters.example.json`). If present, it fully replaces the
  built-in cast — no code changes. Each entry needs the member's Discord `id`,
  a `displayName`, an `animal` + `personality` (feed the prompt), and either a
  `refFile` (used with `REF_BASE_URL`) or a direct `referenceImageUrls` entry.

## 4. Reference image hosting

Host one image per character at stable public URLs, then set `REF_BASE_URL` to the
base and name each file to match the character's `refFile`. GitHub raw works well:
`REF_BASE_URL=https://raw.githubusercontent.com/USER/REPO/main`. Leave `REF_BASE_URL`
blank to use each character's `referenceImageUrls` directly instead.

## 5. Configure

```bash
cp .env.example .env
# then edit .env:
#   DISCORD_TOKEN, GUILD_ID, SOURCE_CHANNEL_IDS, MEME_WALL_CHANNEL_ID
#   IMAGE_BACKEND=gemini,  GEMINI_API_KEY
#   ANTHROPIC_API_KEY (optional), COMPOSER=auto
#   REF_BASE_URL
#   REACTION_THRESHOLD, TARGET_EMOJI, PER_USER_COOLDOWN_SECONDS, MAX_POSTS_PER_HOUR
```

## 6. Run

**Local / VPS:**
```bash
npm install
npm run build      # compiles TypeScript to dist/
npm start          # runs dist/index.js
```

**Keep it alive with pm2** (survives crashes/reboots):
```bash
npm install -g pm2
pm2 start dist/index.js --name meme-bot
pm2 save && pm2 startup
```

**Docker:**
```bash
docker build -t meme-bot .
docker run -d --name meme-bot --env-file .env --restart unless-stopped meme-bot
# mount a custom cast/settings if desired:
#   -v $PWD/characters.json:/app/characters.json
#   -v $PWD/settings.json:/app/settings.json
```

## 7. First-run checks

On startup the console should show:
- `Meme Bot online as <name>`
- `[refs] <Character>: ok` for every character (any `DEAD` means a bad reference URL)
- `registered /meme commands to guild <id>` (if this fails, re-invite with the
  `applications.commands` scope from step 2.3)

Then in Discord: an admin can run `/meme status` to see the live config, or
`/meme set-source #channel` to point it at a channel. React with the target emoji
on an opted-in member's message to trigger a meme.

## 8. Cost & safety

Each meme spends a little **Gemini** credit (image) and, if enabled, **Anthropic**
credit (composer) — Discord is free. Control spend with `REACTION_THRESHOLD`,
`PER_USER_COOLDOWN_SECONDS`, and `MAX_POSTS_PER_HOUR`, and pause anytime with
`/meme pause`. Failed and NSFW-flagged generations are not billed by Gemini.

## Runtime files (not in the package)

- `.env` — secrets/config (git-ignored).
- `settings.json` — created at runtime by `/meme` admin commands (git-ignored).
- `characters.json` — optional cast override (only if you add one).
