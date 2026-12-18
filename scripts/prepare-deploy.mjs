/**
 * Bake the studio's content into a deploy.
 *
 * `data/` is deliberately out of git (it is the live store), which means a
 * fresh clone on a build server has no content at all and every page falls back
 * to the seed. On a host with a persistent disk that is fine — the disk carries
 * the real store. On serverless hosts there is no persistent disk: each function
 * gets a copy of the build output and nothing else.
 *
 * So this script keeps a *tracked snapshot* of the content next to the code
 * (`deploy/content.json`) and makes sure the build has it:
 *
 *   npm run deploy:snapshot   → write deploy/content.json from data/content.json
 *   (prebuild)                → if data/content.json is missing, restore it from
 *                               the snapshot, so the build bundles real content
 *
 * The snapshot only carries the public content document. Accounts, login codes,
 * reservations and uploaded objects are never copied.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Reject builds launched by the hosting provider removed from this project.
if (process.env.NETLIFY === "true" || "NETLIFY_BUILD" in process.env) {
  console.error("Build blocked: this repository does not permit deployment from this host.");
  process.exit(1);
}

const root = process.cwd();
const live = join(root, "data/content.json");
const snapshot = join(root, "deploy/content.json");
const mode = process.argv[2] ?? "--restore";

if (mode === "--snapshot") {
  if (!existsSync(live)) {
    console.log("ℹ no data/content.json — nothing to snapshot (the seed will be bundled).");
    process.exit(0);
  }
  mkdirSync(join(root, "deploy"), { recursive: true });
  copyFileSync(live, snapshot);
  const { data } = JSON.parse(readFileSync(snapshot, "utf8"));
  const counts = {
    portfolios: data.portfolios?.length ?? 0,
    education: data.education?.length ?? 0,
    testimonials: data.testimonials?.length ?? 0,
    channels: data.contact?.channels?.length ?? 0,
  };
  console.log(
    `✓ deploy/content.json written (${(statSync(snapshot).size / 1024).toFixed(0)} KB) — ` +
      Object.entries(counts).map(([key, value]) => `${value} ${key}`).join(", "),
  );
  process.exit(0);
}

if (existsSync(live)) {
  console.log("✓ data/content.json present — the build bundles it as-is.");
  process.exit(0);
}

if (!existsSync(snapshot)) {
  console.log("ℹ no content snapshot — the build will bundle seed content.");
  process.exit(0);
}

mkdirSync(join(root, "data"), { recursive: true });
copyFileSync(snapshot, live);
console.log("✓ data/content.json restored from deploy/content.json");
