import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { collectRouteContract } from "./route-contract.mjs";

const root = resolve(process.cwd());
const adminComponentsRoot = join(root, "src/components/admin");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

export function collectAdminContract() {
  const adminAppPath = join(root, "src/components/admin/AdminApp.tsx");
  const adminAppSource = readFileSync(adminAppPath, "utf8");
  const navStart = adminAppSource.indexOf("const NAV_GROUPS");
  const navEnd = adminAppSource.indexOf("\n];", navStart);
  if (navStart < 0 || navEnd < 0) throw new Error("Admin navigation contract not found");
  const navSource = adminAppSource.slice(navStart, navEnd);
  const navItems = [...navSource.matchAll(/\{\s*id:\s*"([^"]+)"\s*,\s*label:\s*"([^"]+)"/g)]
    .map((match) => ({ id: match[1], label: match[2] }));

  const componentFiles = walk(adminComponentsRoot)
    .filter((file) => /\.(tsx|ts)$/.test(file))
    .map((file) => relative(root, file).split(sep).join("/"))
    .sort();

  const referencedEndpoints = new Set();
  for (const file of [...walk(adminComponentsRoot), ...walk(join(root, "src/app/admin"))]) {
    if (!/\.(tsx|ts)$/.test(file)) continue;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/["'`](\/api\/admin\/[^"'`?]+)["'`]/g)) {
      referencedEndpoints.add(match[1]);
    }
  }

  const serverEndpoints = collectRouteContract()
    .filter((route) => route.path.startsWith("/api/admin/"))
    .map(({ path, methods }) => ({ path, methods }));

  return {
    navItems,
    componentFiles,
    referencedEndpoints: [...referencedEndpoints].sort(),
    serverEndpoints,
  };
}
