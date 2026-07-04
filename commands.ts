import type { ImageBackend } from "./types.js";
import { StubBackend } from "./stub.js";
import { HiggsfieldBackend } from "./higgsfield.js";
import { GeminiBackend } from "./gemini.js";

/** Provider registry. To add a third-party image tool:
 *   1. create src/imageBackend/<name>.ts implementing ImageBackend
 *   2. register it in the switch below
 *   3. set IMAGE_BACKEND=<name> in .env
 *  Nothing else in the bot changes. (spec sec 7) */
export function getImageBackend(name: string): ImageBackend {
  switch (name) {
    case "stub":
      return new StubBackend();
    case "higgsfield":
      return new HiggsfieldBackend();
    case "gemini":
      return new GeminiBackend();
    default:
      throw new Error(`Unknown IMAGE_BACKEND: ${name}`);
  }
}

export type { ImageBackend, ImageSpec, ImageResult, StylePreset } from "./types.js";
export { ReferenceUnavailableError } from "./types.js";
