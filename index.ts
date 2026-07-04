import sharp from "sharp";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ImageBackend, ImageSpec, ImageResult } from "./types.js";

/** Placeholder backend. Renders a plain card with the Element name + prompt so
 *  the whole pipeline (trigger → compose → render → caption → post) can be
 *  exercised end-to-end BEFORE any real image API is wired in. Milestone 0. */
export class StubBackend implements ImageBackend {
  readonly name = "stub";

  async generate(spec: ImageSpec): Promise<ImageResult> {
    const dir = await mkdtemp(join(tmpdir(), "memebot-"));
    const path = join(dir, "still.png");

    const svg = `
      <svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#f4ede1"/>
        <rect x="40" y="40" width="944" height="944" fill="none" stroke="#c9b79c" stroke-width="6"/>
        <text x="512" y="440" font-family="sans-serif" font-size="54" font-weight="700"
              fill="#4a3f30" text-anchor="middle">${escapeXml(spec.element)}</text>
        <text x="512" y="520" font-family="sans-serif" font-size="30"
              fill="#7a6c58" text-anchor="middle">[stub render — ${escapeXml(spec.style)}]</text>
        <text x="512" y="600" font-family="sans-serif" font-size="26"
              fill="#9a8b74" text-anchor="middle">${escapeXml(truncate(spec.prompt, 60))}</text>
      </svg>`;

    await sharp(Buffer.from(svg)).png().toFile(path);
    return { path, provider: this.name };
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!),
  );
}
