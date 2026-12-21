import { readdirSync, statSync } from "node:fs";
import path from "node:path";

const METHOD_NAMES = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(fullPath));
    else if (entry.isFile() && entry.name === "route.ts") files.push(fullPath);
  }
  return files;
}

function compilePath(routePath) {
  const keys = [];
  const source = routePath.split("/").map((segment) => {
    const dynamic = segment.match(/^\[([A-Za-z0-9_]+)\]$/);
    if (!dynamic) return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    keys.push(dynamic[1]);
    return "([^/]+)";
  }).join("/");
  return { regex: new RegExp(`^${source}/?$`), keys };
}

/** Discover API route modules using the existing route-tree contract. */
export function discoverViteApiRoutes(root) {
  const apiRoot = path.join(root, "src/app/api");
  if (!statSync(apiRoot, { throwIfNoEntry: false })?.isDirectory()) return [];
  return walk(apiRoot).map((file) => {
    const relative = path.relative(apiRoot, file).split(path.sep).join("/");
    const routePath = `/api/${relative.replace(/\/route\.ts$/, "")}`;
    const { regex, keys } = compilePath(routePath);
    return {
      file,
      module: `/${path.relative(path.join(root, "migration"), file).split(path.sep).join("/")}`, 
      path: routePath,
      regex,
      keys,
    };
  }).sort((left, right) => right.path.length - left.path.length || left.path.localeCompare(right.path));
}

export function matchViteApiRoute(pathname, routes) {
  for (const route of routes) {
    const match = route.regex.exec(pathname);
    if (!match) continue;
    const params = {};
    for (let index = 0; index < route.keys.length; index += 1) {
      try { params[route.keys[index]] = decodeURIComponent(match[index + 1]); }
      catch { return { route, params: null }; }
    }
    return { route, params };
  }
  return null;
}

export function methodNames(module) {
  return Object.keys(module).filter((name) => METHOD_NAMES.has(name));
}
