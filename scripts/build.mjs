import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { proveCampaign } from "../src/levels/validate.js";

const root = resolve(import.meta.dirname, "..");
const dist = resolve(root, "dist");
const proofs = proveCampaign();
console.log(`Validated ${proofs.length} Fold Atlas levels and par targets`);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
const unusedArt = new Set(["mochi-poses-v2.png", "mochi-poses-v3.png", "mochi-poses.png", "moonstone-island.png"]
  .map(file => `css/art/${file}`));
for (const entry of ["index.html", "legacy.html", "manifest.webmanifest", "sw.js", "css", "icons", "src", "LICENSE", "LICENSES", "THIRD_PARTY_NOTICES.md"]) {
  await cp(resolve(root, entry), resolve(dist, entry), {
    recursive: true, filter: file => !unusedArt.has(relative(root, file).replaceAll("\\", "/"))
  });
}
await mkdir(resolve(dist, "docs"), { recursive: true });
for (const entry of ["fold-atlas-icons.svg", "fold-atlas-tokens.css"]) {
  await cp(resolve(root, "docs", entry), resolve(dist, "docs", entry));
}
const media = resolve(root, "release/final/media");
await cp(resolve(media, "social-preview.jpg"), resolve(dist, "icons/social-preview.jpg"));
if (process.argv.includes("--pages")) {
  await cp(resolve(root, "showcase"), resolve(dist, "showcase"), { recursive: true });
  await cp(media, resolve(dist, "release/final/media"), { recursive: true });
  const showcase = resolve(dist, "showcase/index.html");
  await writeFile(showcase, (await readFile(showcase, "utf8")).replaceAll("../dist/", "../"));
}
if (process.env.WRAP_PUBLIC_URL) {
  const base = new URL(process.env.WRAP_PUBLIC_URL.replace(/\/?$/, "/"));
  if (base.protocol !== "https:") throw new Error("WRAP_PUBLIC_URL must use HTTPS");
  const index = resolve(dist, "index.html");
  await writeFile(index, (await readFile(index, "utf8")).replaceAll(
    'content="icons/social-preview.jpg"', `content="${new URL("icons/social-preview.jpg", base).href}"`));
}
console.log("Built static game in dist/");
