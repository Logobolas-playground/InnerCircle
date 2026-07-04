// One-off: download each character's current reference image and save it as a
// proper PNG into bot/assets/references/ with the canonical filename.
//   npm run fetch-refs
// Then upload those files to your GitHub repo and set REF_BASE_URL.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const REFS = [
  { file: "logobolas.png", url: "https://media.discordapp.net/attachments/1415793100470616064/1522997398224376068/hf_20260703_034021_82c6cf7c-2b9e-4439-a0c2-08ba965098e9.png?ex=6a4a815b&is=6a492fdb&hm=9721b1e5465fbafdc76e80bfabb61942cdac96aeda4179a35b55c93a134ac0a6&=&format=webp&quality=lossless&width=1311&height=1953" },
  { file: "raider.png",    url: "https://media.discordapp.net/attachments/1415793100470616064/1523026743772840106/hf_20260703_034259_c6a547b5-0a4d-4a46-bf05-79dcb5e57e8f.png?ex=6a4a9cb0&is=6a494b30&hm=c6119b18c143df2191c61195d6cf9cec7d3963ad2360bb240b346b1ffca099da&=&format=webp&quality=lossless&width=1311&height=1953" },
  { file: "icat404.png",   url: "https://media.discordapp.net/attachments/1415793100470616064/1522996938843357375/hf_20260703_035202_773eb0bc-c4d2-45a6-8322-992ea360be5d.png?ex=6a4a80ee&is=6a492f6e&hm=4563a42356d081a9bfbc603ad55656a256a1fc7594fe412fe3bbb8cebbf24690&=&format=webp&quality=lossless&width=1311&height=1953" },
  { file: "almonds.png",   url: "https://media.discordapp.net/attachments/1415793100470616064/1523026889164460144/hf_20260703_034618_a72ac073-e9a8-4b4a-92a9-8ca154c27e52.png?ex=6a4a9cd2&is=6a494b52&hm=639081690389d3b29bc78371cc1fbeede7fe80710a11f2387bba056d079c2cbf&=&format=webp&quality=lossless&width=1311&height=1953" },
  { file: "babs.png",      url: "https://media.discordapp.net/attachments/1415793100470616064/1523027023214284850/hf_20260703_034839_8480f7d0-739a-4e39-963a-b21c7eeb63aa.png?ex=6a4a9cf2&is=6a494b72&hm=e4691f8146b01c477f027a57397c9b398c1cc1535f16c1e40669f096d8612c36&=&format=webp&quality=lossless&width=1311&height=1953" },
];

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "references");
await mkdir(outDir, { recursive: true });

let ok = 0;
for (const { file, url } of REFS) {
  try {
    const r = await fetch(url);
    if (!r.ok) { console.error(`FAIL ${file}: HTTP ${r.status} (link may have expired)`); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    const png = await sharp(buf).png().toBuffer(); // normalize webp -> real PNG
    await writeFile(join(outDir, file), png);
    console.log(`saved ${file} (${(png.length / 1024).toFixed(0)} KB)`);
    ok++;
  } catch (e) {
    console.error(`FAIL ${file}:`, e.message);
  }
}
console.log(`\n${ok}/${REFS.length} saved to ${outDir}`);
