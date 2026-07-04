import dotenv from "dotenv";
// override so the .env FILE always wins over any stale shell/session vars
dotenv.config({ override: true });

/** Runtime configuration, loaded from environment. Kept in one place so the
 *  trigger/publisher/backend knobs from the spec (sec 5, sec 10) live together. */
export interface Config {
  discordToken: string;
  guildId: string;
  sourceChannelIds: string[];

  postToWall: boolean;
  postToSource: boolean;
  memeWallChannelId?: string;

  autoPost: boolean;
  ackMessages: boolean;
  reactionThreshold: number;
  targetEmoji: string;
  maxPostsPerHour: number;
  perUserCooldownSeconds: number;

  imageBackend: string;
  captionStyle: string;
  composer: string;
  testForceCharacter?: string;
}

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

function num(name: string, fallback: number): number {
  const v = process.env[name];
  return v === undefined ? fallback : Number(v);
}

export function loadConfig(): Config {
  const postToWall = (process.env.POST_TO_WALL ?? "true") === "true";
  const postToSource = (process.env.POST_TO_SOURCE ?? "false") === "true";
  if (!postToWall && !postToSource) {
    throw new Error("Enable at least one post destination: POST_TO_WALL and/or POST_TO_SOURCE");
  }
  if (postToWall && !process.env.MEME_WALL_CHANNEL_ID) {
    throw new Error("MEME_WALL_CHANNEL_ID is required when POST_TO_WALL=true");
  }

  return {
    discordToken: req("DISCORD_TOKEN"),
    guildId: req("GUILD_ID"),
    sourceChannelIds: req("SOURCE_CHANNEL_IDS").split(",").map((s) => s.trim()).filter(Boolean),

    postToWall,
    postToSource,
    memeWallChannelId: process.env.MEME_WALL_CHANNEL_ID,

    autoPost: (process.env.AUTO_POST ?? "true") === "true",
    ackMessages: (process.env.ACK_MESSAGES ?? "true") === "true",
    reactionThreshold: num("REACTION_THRESHOLD", 3),
    targetEmoji: process.env.TARGET_EMOJI ?? "\u{1F602}",
    maxPostsPerHour: num("MAX_POSTS_PER_HOUR", 6),
    perUserCooldownSeconds: num("PER_USER_COOLDOWN_SECONDS", 600),

    imageBackend: process.env.IMAGE_BACKEND ?? "stub",
    captionStyle: process.env.CAPTION_STYLE ?? "bar",
    composer: process.env.COMPOSER ?? (process.env.ANTHROPIC_API_KEY ? "anthropic" : "default"),
    testForceCharacter: process.env.TEST_FORCE_CHARACTER || undefined,
  };
}
