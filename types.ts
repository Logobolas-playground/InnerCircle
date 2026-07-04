import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Config } from "./config.js";

/** Runtime settings persisted to bot/settings.json. These override the .env
 *  defaults and are changed at runtime via the /meme admin commands, so they
 *  survive restarts. Anything not overridden falls back to the .env Config. */
interface Persisted {
  sourceChannelIds?: string[];
  memeWallChannelId?: string;
  reactionThreshold?: number;
  targetEmoji?: string;
  paused?: boolean;
  optOut: string[]; // member IDs who opted out of being memed
}

const FILE = process.env.SETTINGS_FILE || fileURLToPath(new URL("../settings.json", import.meta.url));

export class Settings {
  private o: Persisted;
  constructor(private cfg: Config) {
    let loaded: Partial<Persisted> = {};
    if (existsSync(FILE)) {
      try { loaded = JSON.parse(readFileSync(FILE, "utf8")); } catch { /* ignore */ }
    }
    this.o = { optOut: [], ...loaded };
  }

  get sourceChannelIds(): string[] { return this.o.sourceChannelIds ?? this.cfg.sourceChannelIds; }
  get memeWallChannelId(): string | undefined { return this.o.memeWallChannelId ?? this.cfg.memeWallChannelId; }
  get reactionThreshold(): number { return this.o.reactionThreshold ?? this.cfg.reactionThreshold; }
  get targetEmoji(): string { return this.o.targetEmoji ?? this.cfg.targetEmoji; }
  get paused(): boolean { return this.o.paused ?? false; }
  get optOut(): string[] { return this.o.optOut; }

  set(part: Partial<Omit<Persisted, "optOut">>): void {
    Object.assign(this.o, part);
    this.save();
  }
  addOptOut(id: string): void {
    if (!this.o.optOut.includes(id)) { this.o.optOut.push(id); this.save(); }
  }
  removeOptOut(id: string): void {
    this.o.optOut = this.o.optOut.filter((x) => x !== id);
    this.save();
  }

  private save(): void {
    writeFileSync(FILE, JSON.stringify(this.o, null, 2));
  }
}
