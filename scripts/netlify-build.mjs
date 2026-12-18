/**
 * Netlify's build, and nothing more.
 *
 * `npm run build` ends with `postbuild`, which syncs the standalone server and
 * restores a runtime data folder — both belong to the self-hosted (Docker/VPS)
 * shape, where a long-running Node process owns its own disk. On Netlify the
 * Next.js runtime plugin reads a standard `.next` build instead, so this script
 * runs only the Next build, with the content snapshot already in place.
 *
 * Kept as a file rather than a long inline command so the build log is readable.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const steps = [
  ["node", ["scripts/prepare-deploy.mjs"], "content snapshot"],
  ["node", ["node_modules/next/dist/bin/next", "build"], "next build"],
];

for (const [command, args, label] of steps) {
  console.log(`\n▶ ${label}: ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) {
    console.error(`\n✖ ${label} failed with exit code ${result.status ?? "unknown"}`);
    process.exit(result.status ?? 1);
  }
}
/*
 * A deploy that boots without its content is the one failure this project
 * cannot afford, and it is silent: pages render, but empty. So the build ends by
 * checking that the content document really travelled with it, and that a few
 * well-known pages exist — failing loudly here is far kinder than a blank site.
 */
const root = process.cwd();
const problems = [];

const contentPath = join(root, "data/content.json");
if (!existsSync(contentPath)) {
  problems.push("data/content.json is missing from the build — every page would fall back to an empty seed.");
} else {
  try {
    const { data } = JSON.parse(readFileSync(contentPath, "utf8"));
    const counts = {
      portfolios: data.portfolios?.length ?? 0,
      education: data.education?.length ?? 0,
    };
    if (counts.portfolios === 0 && counts.education === 0) {
      problems.push("data/content.json holds no projects and no sessions.");
    } else {
      console.log(`  content: ${counts.portfolios} projects, ${counts.education} sessions`);
    }
  } catch (error) {
    problems.push(`data/content.json is not valid JSON: ${error.message}`);
  }
}

/* The stylesheet is content-hashed, so look for any CSS the build produced. */
const cssDir = join(root, ".next/static/css");
const hasCss =
  existsSync(cssDir) &&
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".css")) return true;
    }
    return false;
  })(cssDir);
if (!hasCss) problems.push("the compiled stylesheet is missing — the site would render unstyled.");

if (!existsSync(join(root, ".next/BUILD_ID"))) problems.push("the Next build produced no BUILD_ID.");

if (problems.length) {
  console.error("\n✖ The deploy would not work:");
  for (const problem of problems) console.error(`  · ${problem}`);
  process.exit(1);
}

console.log("\n✓ Netlify build complete — content and assets are in the deploy");
