import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ImageBackend, ImageSpec, ImageResult } from "./types.js";
import { ReferenceUnavailableError } from "./types.js";

/** Google Gemini "Nano Banana" backend (spec sec 6/7).
 *
 *  Unlike Soul, Nano Banana blends the reference image(s) AND follows the scene
 *  prompt - so the character keeps their look while the pose/scene changes.
 *  Uses the Interactions API:
 *    POST {base}/interactions  { model, input:[{text},{image}...], response_format }
 *  Returns a base64 image; we write it to a temp PNG for the caption step.
 *
 *  Auth: GEMINI_API_KEY (Google AI Studio), sent as `x-goog-api-key`.
 */
export class GeminiBackend implements ImageBackend {
  readonly name = "gemini";
  private key: string;
  private model: string;
  private imageSize: string;
  private baseURL: string;

  constructor() {
    this.key = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "";
    this.model = process.env.GEMINI_MODEL ?? "gemini-3.1-flash-image";
    this.imageSize = process.env.GEMINI_IMAGE_SIZE ?? "2K";
    this.baseURL = process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta";
    if (!this.key) throw new Error("Missing GEMINI_API_KEY (get one from Google AI Studio).");
  }

  async generate(spec: ImageSpec): Promise<ImageResult> {
    const input: Record<string, unknown>[] = [{ type: "text", text: spec.prompt }];
    for (const url of spec.referenceImageUrls ?? []) {
      const { data, mime } = await fetchAsBase64(url);
      input.push({ type: "image", mime_type: mime, data });
    }

    const body = {
      model: this.model,
      input,
      response_format: { type: "image", aspect_ratio: spec.aspectRatio, image_size: this.imageSize },
    };

    const res = await fetch(`${this.baseURL}/interactions`, {
      method: "POST",
      headers: { "x-goog-api-key": this.key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);

    const b64 = extractImage(await res.json());
    if (!b64) throw new Error("Gemini: no image found in response.");

    const dir = await mkdtemp(join(tmpdir(), "memebot-gem-"));
    const path = join(dir, "still.png");
    await writeFile(path, Buffer.from(b64, "base64"));
    return { path, provider: this.name };
  }
}

async function fetchAsBase64(url: string): Promise<{ data: string; mime: string }> {
  let r: Response;
  try {
    r = await fetch(url);
  } catch {
    throw new ReferenceUnavailableError(url);
  }
  if (!r.ok) throw new ReferenceUnavailableError(url, r.status);
  const mime = (r.headers.get("content-type") ?? "image/png").split(";")[0];
  const buf = Buffer.from(await r.arrayBuffer());
  return { data: buf.toString("base64"), mime };
}

/** Deep-walk the response for the generated image's base64. The Interactions
 *  API nests it inside `steps[].content[]`; other shapes use output_image /
 *  inline_data. Skips `signature` blobs (thought signatures are base64 too). */
function extractImage(d: any): string | null {
  let best: string | null = null;
  let bestScore = 0;
  const b64 = /^[A-Za-z0-9+/=\r\n]+$/;
  const consider = (val: unknown, isImage: boolean) => {
    if (typeof val !== "string" || val.length < 256 || !b64.test(val)) return;
    const score = (isImage ? 1e12 : 0) + val.length;
    if (score > bestScore) { bestScore = score; best = val; }
  };
  const walk = (node: any) => {
    if (Array.isArray(node)) { for (const x of node) walk(x); return; }
    if (node && typeof node === "object") {
      const inl = node.inline_data ?? node.inlineData;
      if (inl && typeof inl.data === "string") consider(inl.data, true);
      if (typeof node.data === "string") {
        const t = `${node.type ?? ""}${node.mime_type ?? ""}${node.mimeType ?? ""}`;
        consider(node.data, /image/i.test(t));
      }
      for (const k of Object.keys(node)) {
        if (k === "signature") continue; // thought signatures are base64 but not images
        walk(node[k]);
      }
    }
  };
  walk(d);
  return best;
}
