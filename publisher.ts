import { type Character, resolveReferences } from "./characters.js";
import type { ImageSpec, StylePreset } from "./imageBackend/index.js";

/** Meme Composer (spec sec 5 Stage 2 / sec 6).
 *  Builds the image spec + caption for a triggered message. When an Anthropic
 *  key is present it asks Claude Haiku to read the message's mood and return an
 *  {expression, scene}, which enriches the image prompt (the reference image
 *  carries identity; the LLM decides what the character is doing/feeling).
 *  Falls back to a generic reaction prompt if the LLM is unavailable. */

export interface Composition {
  character: Character;
  caption: string;
  imageSpec: ImageSpec;
}

const DEFAULT_EXPRESSION = "expressive reaction to something funny in chat";

export async function compose(author: Character, messageText: string): Promise<Composition> {
  const style: StylePreset = "flat-caricature";
  const caption = sanitizeCaption(messageText);
  const refs = resolveReferences(author);
  const hasRef = refs.length > 0;

  let expression = DEFAULT_EXPRESSION;
  let scene = "";

  if (useLlm()) {
    try {
      const enr = await anthropicEnrich(author, messageText);
      if (enr) {
        if (enr.expression) expression = enr.expression;
        scene = enr.scene ?? "";
      }
    } catch (err) {
      console.warn("[composer] Haiku enrich failed, using default:", (err as Error).message);
    }
  }

  // With a reference image, identity comes from the image, so don't re-describe
  // the character (it fights the reference); just set the reaction + scene.
  const prompt = hasRef
    ? `${expression}${scene ? `, ${scene}` : ""}. Keep the exact same character and art style as the reference image; single character.`
    : `${author.displayName}, a ${author.animal}, ${expression}${scene ? `, ${scene}` : ""}, single character, flat cartoon caricature style`;

  console.log(`[composer] engine=${useLlm() ? "haiku" : "default"} expr="${expression}" scene="${scene}"`);
  console.log(`[composer] prompt="${prompt}"`);

  const imageSpec: ImageSpec = {
    element: author.element,
    referenceImageUrls: refs,
    prompt,
    style,
    aspectRatio: "4:5",
  };

  return { character: author, caption, imageSpec };
}

function useLlm(): boolean {
  const mode = process.env.COMPOSER ?? "auto";
  if (mode === "off") return false;
  if (mode === "anthropic") return true;
  return !!process.env.ANTHROPIC_API_KEY; // "auto"
}

interface Enrichment { expression: string; scene: string }

async function anthropicEnrich(character: Character, messageText: string): Promise<Enrichment | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const model = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001";

  const system =
    `You direct a meme bot's image generation. The character is ${character.displayName}, ` +
    `a ${character.animal}. Personality: ${character.personality}. Given a chat message they ` +
    `just posted, decide how to depict them reacting, as a single-character flat cartoon ` +
    `caricature. Respond with ONLY compact JSON, no prose: ` +
    `{"expression":"<face/emotion, a few words>","scene":"<short setting or action that fits ` +
    `the message, or empty string for a plain portrait>"}.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 200,
      system,
      messages: [{ role: "user", content: messageText.slice(0, 500) }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);

  const data = (await res.json()) as { content?: { text?: string }[] };
  const text = data.content?.[0]?.text ?? "";
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  const parsed = JSON.parse(m[0]) as { expression?: unknown; scene?: unknown };
  return {
    expression: typeof parsed.expression === "string" ? parsed.expression : "",
    scene: typeof parsed.scene === "string" ? parsed.scene : "",
  };
}

function sanitizeCaption(text: string): string {
  const cleaned = text.replace(/<a?:\w+:\d+>/g, "").replace(/<@!?\d+>/g, "").trim();
  return cleaned.length > 140 ? cleaned.slice(0, 139) + "…" : cleaned;
}
