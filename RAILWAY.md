# Deploying to Railway (from GitHub)

Railway runs the bot as an always-on service and redeploys automatically whenever
you push to your GitHub repo. A light bot like this costs a few dollars a month on
the Hobby plan (there's a small trial credit to start).

## 1. Put the bot on GitHub

The repo's **root** must be the `bot/` folder (so `package.json`, `Dockerfile`, and
`railway.json` are at the top level). From the `bot/` folder:

```bash
git init
git add .
git commit -m "Meme bot"
git branch -M main
git remote add origin https://github.com/<you>/<meme-bot-repo>.git
git push -u origin main
```

`.gitignore` already excludes `.env`, `node_modules`, `dist`, and `settings.json`,
so **no secrets get committed** — the token and API keys are set in Railway instead
(step 3). This repo can be private; Railway still builds it.

## 2. Create the Railway project

1. Sign in at https://railway.app (with GitHub).
2. **New Project → Deploy from GitHub repo →** pick your repo, grant access.
3. Railway reads `railway.json` and builds with the `Dockerfile` automatically. The
   first build compiles TypeScript and starts `node dist/index.js`.

## 3. Set environment variables

In the service → **Variables** tab, add these (use the "Raw Editor" to paste
`KEY=value` lines). Mirror your local `.env` but **do not** include quotes:

```
DISCORD_TOKEN=...
GUILD_ID=...
SOURCE_CHANNEL_IDS=...
MEME_WALL_CHANNEL_ID=...
POST_TO_WALL=true
POST_TO_SOURCE=false
ACK_MESSAGES=true
REACTION_THRESHOLD=3
TARGET_EMOJI=🤣
MAX_POSTS_PER_HOUR=6
PER_USER_COOLDOWN_SECONDS=900
IMAGE_BACKEND=gemini
CAPTION_STYLE=bar
GEMINI_API_KEY=...
COMPOSER=auto
ANTHROPIC_API_KEY=...
REF_BASE_URL=https://raw.githubusercontent.com/Logobolas-playground/InnerCircle/main
```

Saving variables triggers a redeploy. (Leave `TEST_FORCE_CHARACTER` unset in
production.)

## 4. Persist runtime settings (recommended)

Railway's container filesystem is **ephemeral** — it resets on every redeploy. The
`/meme` admin commands write to `settings.json`, and member opt-outs live there too,
so without a volume those changes are lost on the next deploy.

To keep them: service → **Settings → Volumes → add a volume**, mount path `/data`.
Then add a variable:

```
SETTINGS_FILE=/data/settings.json
```

Now `/meme set-source`, `/meme pause`, opt-outs, etc. survive redeploys. (Your
`.env`/Variables remain the defaults for anything not overridden by a command.)

## 5. Verify

Open the service **Deploy Logs**. You should see:

- `Meme Bot online as <name>`
- `[refs] <Character>: ok` for all five
- `registered /meme commands to guild <id>` — if this errors, re-invite the bot with
  the `applications.commands` scope (see `DEPLOY.md` §2).

Then in Discord, run `/meme status` or react with the trigger emoji to test.

## 6. Updating the bot

Just `git push` — Railway rebuilds and redeploys automatically. No manual steps.

## 7. Cost control

Each meme spends a little Gemini (and Anthropic, if enabled) credit; Railway bills
for uptime/usage (a few $/mo for this). Throttle with `REACTION_THRESHOLD`,
`PER_USER_COOLDOWN_SECONDS`, `MAX_POSTS_PER_HOUR`, and `/meme pause`. Set spend
alerts in the Railway, Google, and Anthropic dashboards.
