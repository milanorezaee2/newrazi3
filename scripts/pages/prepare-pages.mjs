// Turn the Vite `dist/` into a GitHub Pages project-site artifact.
//
// Vite rewrites the hashed module URLs for `--base=/<repo>/`, but the app also
// names public files as absolute strings ("/images/…", "/videos/…", "/fonts/…").
// Prefix those at the boundary of a string/url() so Pages never looks for them
// at the domain root, then add the SPA fallback GitHub Pages needs.
import { copyFile, readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

const dist = process.env.PAGES_DIST || "dist";
const base = (process.env.PAGES_BASE || "/newrazi3").replace(/\/+$/, "");
const textExts = new Set([".html", ".js", ".css", ".json", ".webmanifest", ".svg"]);
const prefixes = ["/images/", "/videos/", "/fonts/", "/assets/"];
const boundary = /([\s"'`(=,+])/;

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await files(full)));
    else out.push(full);
  }
  return out;
}

let rewritten = 0;
for (const file of await files(dist)) {
  if (!textExts.has(extname(file))) continue;
  const text = await readFile(file, "utf8");
  let next = text;
  for (const prefix of prefixes) {
    const target = `${base}${prefix}`;
    next = next.replace(new RegExp(`${boundary.source}${prefix.replace(/\//g, "\\/")}`, "g"), (_, lead) => `${lead}${target}`);
  }
  if (next !== text) {
    await writeFile(file, next);
    rewritten += 1;
  }
}

await copyFile(join(dist, "index.html"), join(dist, "404.html"));
await writeFile(join(dist, ".nojekyll"), "");
console.log(`pages: base ${base}, rewrote ${rewritten} files, added 404.html`);
