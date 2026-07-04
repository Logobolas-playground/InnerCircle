/** Character registry - the five launch members (spec sec 2).
 *  The bot keys on the Discord snowflake `id` (never changes), NOT the username.
 *  `element` is the canonical Higgsfield Element name.
 *  `referenceImageUrls` are canonical reference images for the character; the
 *  Higgsfield backend blends these for identity consistency (Nano Banana path).
 *  Leave empty until you have hosted reference-image URLs; with the stub backend
 *  they're unused. */

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface Character {
  /** Discord member ID (snowflake) - the stable key. */
  id: string;
  /** Current Discord username (may change; informational only). */
  username: string;
  /** Display / character name. */
  displayName: string;
  /** Canonical Higgsfield Element name. */
  element: string;
  /** Canonical reference image URLs (fallback / direct). */
  referenceImageUrls?: string[];
  /** Filename used when REF_BASE_URL hosting is configured (e.g. "logobolas.png"). */
  refFile?: string;
  /** Animal / look, used in prompt construction. */
  animal: string;
  /** Personality read that guides caption tone & character selection (sec 2). */
  personality: string;
  /** Opted in to being memed (all five seeded true). */
  optIn: boolean;
}

const BUILTIN: Character[] = [
  {
    id: "919053861833031681",
    username: "raider1311",
    displayName: "Raider1311",
    element: "Raider1311",
    referenceImageUrls: ["https://media.discordapp.net/attachments/1415793100470616064/1523026743772840106/hf_20260703_034259_c6a547b5-0a4d-4a46-bf05-79dcb5e57e8f.png?ex=6a4a9cb0&is=6a494b30&hm=c6119b18c143df2191c61195d6cf9cec7d3963ad2360bb240b346b1ffca099da&=&format=webp&quality=lossless&width=1311&height=1953"],
    refFile: "raider.png",
    animal: "cat (captain, red shirt)",
    personality: "Hype-man, golden-retriever energy, over-the-top, devoted cat dad",
    optIn: true,
  },
  {
    id: "114399117605601286",
    username: "logobolas",
    displayName: "Logobolas",
    element: "Logobolas",
    referenceImageUrls: ["https://media.discordapp.net/attachments/1415793100470616064/1522997398224376068/hf_20260703_034021_82c6cf7c-2b9e-4439-a0c2-08ba965098e9.png?ex=6a4a815b&is=6a492fdb&hm=9721b1e5465fbafdc76e80bfabb61942cdac96aeda4179a35b55c93a134ac0a6&=&format=webp&quality=lossless&width=1311&height=1953"],
    refFile: "logobolas.png",
    animal: "golden retriever (tinfoil hat)",
    personality: "Warm philosopher-dad, dog guy, conspiracy-tangent humor",
    optIn: true,
  },
  {
    id: "909454552749719612",
    username: "icat303", // display name in-server is iCat404
    displayName: "iCat404",
    element: "iCat404-v2",
    referenceImageUrls: ["https://media.discordapp.net/attachments/1415793100470616064/1522996938843357375/hf_20260703_035202_773eb0bc-c4d2-45a6-8322-992ea360be5d.png?ex=6a4a80ee&is=6a492f6e&hm=4563a42356d081a9bfbc603ad55656a256a1fc7594fe412fe3bbb8cebbf24690&=&format=webp&quality=lossless&width=1311&height=1953"],
    refFile: "icat404.png",
    animal: "cat (glasses, den-mother)",
    personality: "Wise den-mother, techy/cybersecurity, calm",
    optIn: true,
  },
  {
    id: "118557862808125442",
    username: "almonds13513",
    displayName: "Almonds",
    element: "Almonds",
    referenceImageUrls: ["https://media.discordapp.net/attachments/1415793100470616064/1523026889164460144/hf_20260703_034618_a72ac073-e9a8-4b4a-92a9-8ca154c27e52.png?ex=6a4a9cd2&is=6a494b52&hm=639081690389d3b29bc78371cc1fbeede7fe80710a11f2387bba056d079c2cbf&=&format=webp&quality=lossless&width=1311&height=1953"],
    refFile: "almonds.png",
    animal: "deadpan grey cat (bow & arrow)",
    personality: "Dry, economical, deadpan; 'delet gaem' energy",
    optIn: true,
  },
  {
    id: "706158361455886430",
    username: "midnightbarbarella",
    displayName: "Babs (Midnight Barbarella)",
    element: "Midnight Barbarella",
    referenceImageUrls: ["https://media.discordapp.net/attachments/1415793100470616064/1523027023214284850/hf_20260703_034839_8480f7d0-739a-4e39-963a-b21c7eeb63aa.png?ex=6a4a9cf2&is=6a494b72&hm=e4691f8146b01c477f027a57397c9b398c1cc1535f16c1e40669f096d8612c36&=&format=webp&quality=lossless&width=1311&height=1953"],
    refFile: "babs.png",
    animal: "raccoon (Jersey trash-panda)",
    personality: "Warm chaos-muse, bubbly, into everything",
    optIn: true,
  },
];

/** Optional external cast: if bot/characters.json exists it fully replaces the
 *  built-in five, so the bot can be deployed to a different server/community
 *  without editing code. Falls back to BUILTIN otherwise. */
function loadCharacters(): Character[] {
  const f = fileURLToPath(new URL("../characters.json", import.meta.url));
  if (existsSync(f)) {
    try {
      const arr = JSON.parse(readFileSync(f, "utf8"));
      if (Array.isArray(arr) && arr.length) {
        console.log(`[characters] loaded ${arr.length} from characters.json`);
        return arr as Character[];
      }
    } catch (e) {
      console.warn("[characters] characters.json parse failed, using built-in:", (e as Error).message);
    }
  }
  return BUILTIN;
}

export const CHARACTERS: Character[] = loadCharacters();

const BY_ID = new Map(CHARACTERS.map((c) => [c.id, c]));

export function characterFor(userId: string): Character | undefined {
  return BY_ID.get(userId);
}

/** Opt-in gate (sec 10): only members present & opted-in can be memed. */
export function isOptedIn(userId: string): boolean {
  return BY_ID.get(userId)?.optIn ?? false;
}

/** Flexible lookup by id, username, displayName, or element (for TEST_FORCE_CHARACTER). */
export function characterByAny(key: string): Character | undefined {
  const k = key.trim().toLowerCase();
  return CHARACTERS.find(
    (c) =>
      c.id === key ||
      c.username.toLowerCase() === k ||
      c.displayName.toLowerCase() === k ||
      c.element.toLowerCase() === k,
  );
}

/** Effective reference URLs for a character: if REF_BASE_URL is set and the
 *  character has a refFile, build the hosted URL; otherwise use the hardcoded
 *  referenceImageUrls. One env var swaps the whole hosting scheme. */
export function resolveReferences(c: Character): string[] {
  const base = process.env.REF_BASE_URL?.replace(/\/+$/, "");
  if (base && c.refFile) return [`${base}/${c.refFile}`];
  return c.referenceImageUrls ?? [];
}
