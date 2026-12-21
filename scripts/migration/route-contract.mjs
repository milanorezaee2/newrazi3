import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const root = resolve(process.cwd());
const appRoot = join(root, "src/app");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function routeSegment(segment, { publicRoute }) {
  const catchAll = segment.match(/^\[\.\.\.(.+)\]$/);
  if (catchAll) return `*${catchAll[1]}`;
  const optionalCatchAll = segment.match(/^\[\[\.\.\.(.+)\]\]$/);
  if (optionalCatchAll) return `*${optionalCatchAll[1]}?`;
  const dynamic = segment.match(/^\[(.+)\]$/);
  if (!dynamic) return segment;
  if (publicRoute && dynamic[1] === "locale") return null;
  return `:${dynamic[1]}`;
}

function routePath(relativeFile, kind) {
  const parts = relativeFile.split(sep);
  parts.pop();
  const isAdmin = parts[0] === "admin";
  const publicRoute = !isAdmin && parts[0] === "[locale]";
  const cleanParts = parts
    .filter((part) => !(part.startsWith("(") && part.endsWith(")")))
    .map((part) => routeSegment(part, { publicRoute }))
    .filter(Boolean);
  if (kind === "api" && cleanParts[0] === "api") return `/${cleanParts.join("/")}`;
  if (kind === "page" && cleanParts[0] === "[locale]") cleanParts.shift();
  return cleanParts.length ? `/${cleanParts.join("/")}` : "/";
}

function methodsFor(source, kind) {
  if (kind !== "api") return [];
  return [...source.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g)]
    .map((match) => match[1])
    .sort();
}

export function collectRouteContract() {
  return walk(appRoot)
    .map((absolute) => {
      const name = absolute.split(sep).at(-1);
      let kind;
      if (name === "page.tsx") kind = "page";
      else if (name === "route.ts") kind = "api";
      else if (name === "sitemap.ts" || name === "robots.ts") kind = "metadata";
      else return null;

      const sourcePath = relative(root, absolute).split(sep).join("/");
      const source = readFileSync(absolute, "utf8");
      const routeKind = kind === "metadata" ? name.slice(0, -3) : kind;
      return {
        kind: routeKind,
        path: routePath(relative(appRoot, absolute), kind),
        methods: methodsFor(source, kind),
        source: sourcePath,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.path.localeCompare(b.path) || a.kind.localeCompare(b.kind) || a.source.localeCompare(b.source));
}
