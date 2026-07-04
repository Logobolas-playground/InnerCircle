import type { ImageBackend, ImageSpec, ImageResult } from "./types.js";

/** Higgsfield Cloud API backend - SOUL endpoint (spec sec 6/7).
 *
 *  Auth: split headers `hf-api-key` + `hf-secret` (NOT Authorization: Key).
 *  Flow: POST /v1/text2image/soul (nested `params` body) -> request_id,
 *        then GET /requests/{id}/status until completed.
 *  Character likeness: pass a reference image URL via params.image_reference,
 *  or a Soul-ID via params.custom_reference_id.
 *
 *  Credentials from env: HIGGSFIELD_API_KEY + HIGGSFIELD_API_SECRET, or
 *  HF_CREDENTIALS=key:secret. Never hardcoded.
 */

interface HiggsfieldConfig {
  key: string;
  secret: string;
  baseURL: string;
  size: string; // width_and_height, e.g. "1152x2048"
  quality: string; // e.g. "720p"
  styleId?: string;
  soulId?: string; // custom_reference_id
  pollIntervalMs: number;
  maxPollMs: number;
}

function resolveKeySecret(): { key: string; secret: string } {
  let key = process.env.HIGGSFIELD_API_KEY || process.env.HF_API_KEY || "";
  let secret = process.env.HIGGSFIELD_API_SECRET || process.env.HF_SECRET || process.env.HF_API_SECRET || "";
  const combined = process.env.HF_CREDENTIALS;
  // A combined "key:secret" may live in HF_CREDENTIALS ...
  if ((!key || !secret) && combined && combined.includes(":")) {
    const i = combined.indexOf(":");
    key = key || combined.slice(0, i);
    secret = secret || combined.slice(i + 1);
  }
  // ... or accidentally inside the key field itself ("uuid:secret" or "uuid:").
  if (key.includes(":")) {
    const i = key.indexOf(":");
    const inlineSecret = key.slice(i + 1);
    key = key.slice(0, i);
    if (!secret && inlineSecret) secret = inlineSecret;
  }
  return { key: key.trim(), secret: secret.trim() };
}

interface HfJobResult { raw?: { url: string }; min?: { url: string }; url?: string }
interface HfResponse {
  status?: string;
  request_id?: string;
  id?: string;
  images?: { url: string }[];
  jobs?: { status?: string; results?: HfJobResult | null }[];
}
const DONE = ["completed", "failed", "nsfw", "canceled", "cancelled"];
function jobStatus(d: HfResponse): string | undefined { return d.jobs?.[0]?.status ?? d.status; }
function jobUrl(d: HfResponse): string | undefined {
  const r = d.jobs?.[0]?.results;
  return r?.raw?.url ?? r?.min?.url ?? r?.url ?? d.images?.[0]?.url;
}

export class HiggsfieldBackend implements ImageBackend {
  readonly name = "higgsfield";
  private cfg: HiggsfieldConfig;

  constructor(overrides: Partial<HiggsfieldConfig> = {}) {
    const { key, secret } = resolveKeySecret();
    this.cfg = {
      key: overrides.key ?? key,
      secret: overrides.secret ?? secret,
      baseURL: overrides.baseURL ?? process.env.HIGGSFIELD_BASE_URL ?? "https://platform.higgsfield.ai",
      size: overrides.size ?? process.env.HIGGSFIELD_SOUL_SIZE ?? "1152x2048",
      quality: overrides.quality ?? process.env.HIGGSFIELD_SOUL_QUALITY ?? "720p",
      styleId: overrides.styleId ?? process.env.HIGGSFIELD_SOUL_STYLE_ID,
      soulId: overrides.soulId ?? process.env.HIGGSFIELD_SOUL_ID,
      pollIntervalMs: overrides.pollIntervalMs ?? 2000,
      maxPollMs: overrides.maxPollMs ?? 300000,
    };
    if (!this.cfg.key || !this.cfg.secret) {
      throw new Error("Missing Higgsfield key/secret: set HIGGSFIELD_API_KEY + HIGGSFIELD_API_SECRET (or HF_CREDENTIALS=key:secret).");
    }
  }

  private headers(): Record<string, string> {
    return {
      "hf-api-key": this.cfg.key,
      "hf-secret": this.cfg.secret,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
  }

  async generate(spec: ImageSpec): Promise<ImageResult> {
    const params: Record<string, unknown> = {
      prompt: spec.prompt,
      quality: this.cfg.quality,
      batch_size: 1,
      width_and_height: this.cfg.size,
      enhance_prompt: false,
      style_strength: 1,
      seed: Math.floor(Math.random() * 1e6),
    };
    if (this.cfg.styleId) params.style_id = this.cfg.styleId;
    if (this.cfg.soulId) {
      params.custom_reference_id = this.cfg.soulId;
      params.custom_reference_strength = 1;
    }
    const ref = spec.referenceImageUrls?.[0];
    if (ref) params.image_reference = { type: "image_url", image_url: ref };

    const submitRes = await fetch(`${this.cfg.baseURL}/v1/text2image/soul`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ params, webhook: null }),
    });
    if (!submitRes.ok) {
      throw new Error(`Higgsfield Soul submit failed: ${submitRes.status} ${await submitRes.text()}`);
    }

    let data = (await submitRes.json()) as HfResponse;
    const reqId = data.id ?? data.request_id;
    if (jobStatus(data) !== "completed" && reqId) {
      data = await this.poll(reqId);
    }

    const st = jobStatus(data);
    if (st === "nsfw") throw new Error("Higgsfield: content flagged NSFW (credits refunded).");
    if (st !== "completed") throw new Error(`Higgsfield: generation ${st ?? "unknown"}.`);

    const url = jobUrl(data);
    if (!url) throw new Error("Higgsfield: completed response had no image URL.");
    return { url, provider: this.name };
  }

  private async poll(requestId: string): Promise<HfResponse> {
    const deadline = Date.now() + this.cfg.maxPollMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, this.cfg.pollIntervalMs));
      const res = await fetch(`${this.cfg.baseURL}/requests/${requestId}/status`, { headers: this.headers() });
      if (!res.ok) throw new Error(`Higgsfield status check failed: ${res.status}`);
      const data = (await res.json()) as HfResponse;
      if (DONE.includes(jobStatus(data) ?? "")) return data;
    }
    throw new Error("Higgsfield: polling timed out.");
  }
}
