# Local test environment

Two independent things can be tested separately, which is the whole point of the
adapter design:

1. **The Discord side** - triggers, gating, posting, buttons. Runs against the
   **stub** image backend, so it needs NO Higgsfield key. Do this first.
2. **The image side** - the real Higgsfield adapter. Tested later against an API
   key (see "Higgsfield API notes" at the bottom).

The stub pipeline is already verified: render + caption overlay produces a valid
PNG (`npm run build` then the bot posts stub cards). So Discord testing can start now.

## A. Test the Discord side (no Higgsfield needed)

### 1. Create a throwaway test server
In Discord: **+ -> Create My Own -> For me and my friends**. This is your sandbox;
the five real members are NOT involved yet.

### 2. Create the bot application + token
- Go to https://discord.com/developers/applications -> **New Application**.
- **Bot** tab -> **Reset Token** -> copy the token (this is `DISCORD_TOKEN`).
- Scroll to **Privileged Gateway Intents** -> enable **MESSAGE CONTENT INTENT**
  (required; the bot reads message text). Server Members intent not needed for MVP.

### 3. Invite the bot to your test server
- **OAuth2 -> URL Generator**: scopes `bot`; bot permissions: **Read Messages/View
  Channels**, **Send Messages**, **Attach Files**, **Read Message History**.
- Open the generated URL, pick your test server, authorize.

### 4. Get the IDs
Enable **Developer Mode** (User Settings -> Advanced), then right-click to
**Copy Server ID** and **Copy Channel ID** for a source channel and a wall channel
(you can make a `#meme-wall`).

### 5. Configure and run
```bash
cd bot
cp .env.example .env
# edit .env: DISCORD_TOKEN, GUILD_ID, SOURCE_CHANNEL_IDS, MEME_WALL_CHANNEL_ID
# leave IMAGE_BACKEND=stub  and  REACTION_THRESHOLD low (e.g. 1) for easy testing
npm install
npm run dev
```
You should see `Meme Bot online as <name>` in the console.

### 6. Trigger a meme
IMPORTANT: for local testing, temporarily add your OWN test account to the opt-in
list so you can trigger it. In `src/characters.ts`, add a row with your test
account's member ID (or lower the gate and test with a seeded member ID). Then:

- Post a message in the source channel.
- React to it with the target emoji until it hits `REACTION_THRESHOLD`.
- The bot renders a stub card, overlays your message as the caption, and posts it
  to `#meme-wall` (and/or the source channel per `POST_TO_WALL`/`POST_TO_SOURCE`)
  with **Delete** / **Report** buttons. Click Delete to confirm the button works.

### What each knob does while testing
- `REACTION_THRESHOLD=1` - fire on a single reaction (fast iteration).
- `POST_TO_SOURCE=true` - also see it reply in-channel.
- `MAX_POSTS_PER_HOUR`, `PER_USER_COOLDOWN_SECONDS` - raise/lower to test the caps.

## B. When ready, test the image side
Set `IMAGE_BACKEND=higgsfield` and provide credentials (see below) once the
Higgsfield adapter is built. Until then, `stub` keeps the Discord loop fully testable.

---

## Higgsfield API notes (for the image adapter)

- **Auth**: get a KEY_ID + KEY_SECRET at https://cloud.higgsfield.ai (API Keys).
  Header: `Authorization: Key {KEY_ID}:{KEY_SECRET}`. Or env `HF_CREDENTIALS=id:secret`.
- **SDK**: `npm install @higgsfield/client` (use the v2 client, server-side only).
- **Pattern**: async queue. POST to `https://platform.higgsfield.ai/{model_id}`
  with `{ prompt, aspect_ratio, resolution }`, then poll
  `/requests/{request_id}/status` or use a webhook. Result URL arrives on `completed`.
- **Model IDs** look like `higgsfield-ai/soul/standard`, `reve/text-to-image`,
  `bytedance/seedream/v4/edit`. The exact **Nano Banana** model_id is in the
  Models Gallery (needs a logged-in dashboard or a test key to confirm).
- **OPEN QUESTION - confirm with the test key**: our proven consistency came from
  workspace **Elements**, which do not appear to be a public-API concept. The API's
  reference mechanisms are Soul **SoulId** (`custom_reference_id`) - the trainer that
  struggled with the flat cartoon faces - and Nano Banana's **multi-image reference**
  (pass canonical reference image URLs directly, up to ~14). The likely path is
  Nano Banana + reference images rather than a saved Element. First API test should
  validate that reference-image consistency holds for one character before we build
  the full adapter around it.

---

## C. Higgsfield setup (funded API) — step by step

The Cloud API bills from its OWN credit pool, separate from the consumer app
subscription. Fund that account first or every call returns an insufficient-credits error.

1. **Create/fund the API account.** Go to https://cloud.higgsfield.ai, sign in,
   and add credits (this is separate from any app subscription you already pay for).
2. **Generate a key.** Dashboard -> API Keys -> create a key. You get a
   KEY_ID and KEY_SECRET pair.
3. **Find the model_id.** Dashboard -> Models -> open **Nano Banana** (or
   Nano Banana 2 Lite - both accept reference images for character likeness).
   Copy the `model_id` string shown in its API example (namespaced, like
   `higgsfield-ai/soul/standard`). The short name `nano_banana` is the app's
   internal id and may not be the REST id - use exactly what the gallery shows.
4. **Fill `.env`:**
   ```
   HF_CREDENTIALS=YOUR_KEY_ID:YOUR_KEY_SECRET
   HIGGSFIELD_MODEL_ID=<the model_id from the gallery>
   # HIGGSFIELD_RESOLUTION=2k     # set for Nano Banana 2/Pro; leave unset for base Nano Banana
   ```
5. **Test connectivity BEFORE the bot.** Load the env vars, then run the script:
   - PowerShell:
     ```powershell
     Get-Content .env | ForEach-Object { if ($_ -match '^\s*([^#][^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1].Trim(), ($matches[2] -replace '\s+#.*$','').Trim()) } }
     node test-higgsfield.mjs "a golden retriever in a tinfoil hat, flat cartoon caricature"
     ```
   - It prints the request/response and saves `test-output.png`. Success = a real
     image and `status: completed`.
6. **Read the output for two things:** the exact response shape (so we confirm the
   image URL path) and, if you pass reference images later, the correct body key
   (set `HIGGSFIELD_REFERENCE_PARAM` if it isn't `image_urls`).
7. **Go live through Higgsfield.** Set `IMAGE_BACKEND=higgsfield` in `.env`,
   restart the bot, and trigger a meme as usual.

### Cost & safety notes
- **Only successful images are billed** - failed and NSFW-flagged generations are
  auto-refunded. NSFW is a free moderation signal.
- Outputs are retained >=7 days on Higgsfield; the bot re-hosts the final image to
  Discord immediately, so that's fine.
- Keep the bot's per-hour / per-user caps sane on the real channel, and set a
  hard $/day ceiling on the API account as a backstop.

### Character likeness (next step after the test passes)
`referenceImageUrls` is empty for all five characters, so Higgsfield renders will
be on-theme but NOT the locked Element faces until we supply reference images.
To get the real faces: host each character's canonical reference image(s) at a
public URL and paste them into `referenceImageUrls` in `src/characters.ts`. The
adapter blends them via the Nano Banana reference path.
