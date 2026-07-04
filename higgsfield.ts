/** Image backend adapter (spec sec 6/7).
 *
 *  This is the seam for third-party image tools. Every provider - the stub,
 *  Higgsfield, or any future API - implements this one interface, so the rest
 *  of the bot never knows or cares which one is active.
 *
 *  RULES baked in from the R&D findings (sec 6):
 *   - v1 renders SINGLE-CHARACTER stills only (no multi-character frames).
 *   - Identity comes from the character's reference image(s), passed as
 *     referenceImageUrls (Nano Banana multi-image reference path), and/or a
 *     named Element if the backend supports it.
 *   - Captions are NOT burned in by the model here; we overlay them ourselves
 *     (see caption.ts) for legible, consistent typography.
 */

export type StylePreset = "flat-caricature" | "quote-card";

export interface ImageSpec {
  /** Canonical Higgsfield Element name for the chosen character (if the
   *  backend can reference Elements by name). */
  element: string;
  /** Canonical reference image URLs for the character. Preferred consistency
   *  path for the public API (Nano Banana blends up to ~8 references). */
  referenceImageUrls?: string[];
  /** Scene / reaction description (no caption text - that's overlaid later). */
  prompt: string;
  style: StylePreset;
  aspectRatio: string; // e.g. "1:1", "4:5"
}

export interface ImageResult {
  /** Local file path OR remote URL to the rendered still. */
  path?: string;
  url?: string;
  /** Which provider produced it (for logging / the Milestone 4 scorecard). */
  provider: string;
}

export interface ImageBackend {
  readonly name: string;
  generate(spec: ImageSpec): Promise<ImageResult>;
}

/** Thrown when a character's reference image can't be fetched (expired link,
 *  moved/deleted). Lets the bot report a clear cause instead of a generic error. */
export class ReferenceUnavailableError extends Error {
  constructor(public url: string, public status?: number) {
    super(`Reference image unavailable${status ? ` (HTTP ${status})` : ""}: ${url}`);
    this.name = "ReferenceUnavailableError";
  }
}
