import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, resolve, sep } from "node:path";

const root = resolve(process.cwd());
const publicRoot = join(root, "public");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

export function collectMediaContract() {
  return walk(publicRoot)
    .map((absolute) => {
      const bytes = readFileSync(absolute);
      return {
        path: `/${relative(publicRoot, absolute).split(sep).join("/")}`,
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}
