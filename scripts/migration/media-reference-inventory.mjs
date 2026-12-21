import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { extname, join, relative, resolve, sep } from "node:path";

const root = resolve(process.cwd());
const publicRoot = join(root, "public");
const DATA_SOURCES = [
  ["current-local-content", "data/content.json"],
  ["live-content-local-backup", "data/content.pre-vite-supabase.json"],
  ["deploy-content-local-backup", "data/deploy-content.pre-vite-supabase.json"],
  ["tracked-deploy-content", "deploy/content.json"],
];
const MEDIA_EXTENSIONS = new Set([
  ".avif", ".bmp", ".gif", ".jpeg", ".jpg", ".m3u8", ".m4a", ".mov", ".mp3", ".mp4", ".oga", ".ogg",
  ".otf", ".pdf", ".png", ".svg", ".ttf", ".wav", ".webm", ".webp", ".woff", ".woff2",
]);
const MEDIA_FIELD = /(?:image|avatar|cover|poster|thumbnail|preview|video|audio|recording|storagekey|media|file|asset|src|hls)/i;
const PRIVATE_FIELDS = /^(?:storageKey)$/i;
const RUNTIME_DIRS = ["uploads", "public/uploads", "data/uploads", "var/uploads", "tmp/uploads", "storage"];

function walk(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function pointerPart(value) {
  return String(value).replaceAll("~", "~0").replaceAll("/", "~1");
}

function classify(key, value) {
  const text = String(value).trim();
  if (PRIVATE_FIELDS.test(key)) return "private_storage_key";
  if (/^data:(image|video|audio)\//i.test(text)) return "inline_media_data";
  if (/^https?:\/\//i.test(text)) {
    let urlPath = "";
    try { urlPath = new URL(text).pathname; } catch { return MEDIA_FIELD.test(key) ? "external_media_url" : null; }
    if (MEDIA_FIELD.test(key) || MEDIA_EXTENSIONS.has(extname(urlPath).toLowerCase())) return "external_media_url";
  }
  if (/^\/api\/(?:media|academy\/videos|academy\/library)\//i.test(text)) return "runtime_media_api";
  if (/^\/(?:api\/media|api\/academy\/videos|api\/academy\/library)(?:\/|\?|$)/i.test(text)) return "runtime_media_api";
  const looksLikePath = text.startsWith("/") || text.startsWith("./") || text.startsWith("../") || MEDIA_EXTENSIONS.has(extname(text.split(/[?#]/)[0]).toLowerCase());
  if (looksLikePath && (MEDIA_FIELD.test(key) || MEDIA_EXTENSIONS.has(extname(text.split(/[?#]/)[0]).toLowerCase()))) return "local_or_relative_media_path";
  return null;
}

function sanitizeReference(kind, value) {
  const text = String(value).trim();
  if (kind === "private_storage_key") return `<redacted private key; extension ${extname(text) || "unknown"}>`;
  if (kind === "inline_media_data") return `<inline ${text.slice(5, text.indexOf(";")) || "media"} payload omitted>`;
  if (kind === "external_media_url") {
    try {
      const url = new URL(text);
      return `${url.origin}${url.pathname}`;
    } catch { return "<invalid external URL omitted>"; }
  }
  if (kind === "runtime_media_api" || kind === "local_or_relative_media_path") return text.split(/[?#]/)[0];
  return text;
}

function resolution(kind, value) {
  const text = String(value).trim();
  if (kind === "private_storage_key") return "private-object-reference-not-inspected";
  if (kind === "external_media_url") return "external-host-not-fetched";
  if (kind === "inline_media_data") return "inline-payload-not-copied";
  if (kind === "runtime_media_api") return "application-runtime-endpoint-not-a-public-file";
  if (!text.startsWith("/")) return "relative-reference-needs-runtime-context";
  const absolute = resolve(publicRoot, `.${text.split(/[?#]/)[0]}`);
  if (!absolute.startsWith(`${publicRoot}${sep}`) && absolute !== publicRoot) return "unsafe-path-outside-public-root";
  return existsSync(absolute) && statSync(absolute).isFile() ? "resolved-in-public" : "missing-from-public";
}

function collectFrom(value, sourceName, records, jsonPath = "") {
  if (Array.isArray(value)) {
    value.forEach((child, index) => collectFrom(child, sourceName, records, `${jsonPath}/${index}`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${jsonPath}/${pointerPart(key)}`;
    if (typeof child === "string") {
      const kind = classify(key, child);
      if (kind) records.push({
        source: sourceName,
        jsonPointer: childPath,
        field: key,
        kind,
        reference: sanitizeReference(kind, child),
        resolution: resolution(kind, child),
      });
    } else collectFrom(child, sourceName, records, childPath);
  }
}

export function collectMediaReferenceInventory() {
  const references = [];
  const inputSources = [];
  for (const [label, relativePath] of DATA_SOURCES) {
    const absolute = join(root, relativePath);
    if (!existsSync(absolute)) continue;
    const bytes = readFileSync(absolute);
    const doc = JSON.parse(bytes.toString("utf8"));
    const data = doc.data && typeof doc.data === "object" ? doc.data : doc;
    collectFrom(data, label, references);
    inputSources.push({
      label,
      path: relativePath,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  }

  const publicAssetPaths = walk(publicRoot).map((absolute) => `/${relative(publicRoot, absolute).split(sep).join("/")}`);
  const runtimeDirectories = RUNTIME_DIRS.map((path) => ({ path, present: existsSync(join(root, path)) }));
  const countsByKind = Object.fromEntries([...new Set(references.map((entry) => entry.kind))].sort().map((kind) => [kind, references.filter((entry) => entry.kind === kind).length]));
  const countsByResolution = Object.fromEntries([...new Set(references.map((entry) => entry.resolution))].sort().map((status) => [status, references.filter((entry) => entry.resolution === status).length]));

  return {
    schemaVersion: 1,
    scope: "local data snapshots and checked-in public assets only; this does not inspect production Redis, object storage, CDN, or remote media hosts",
    inputSources,
    publicAssetCount: publicAssetPaths.length,
    references,
    countsByKind,
    countsByResolution,
    workspaceRuntimeDirectories: runtimeDirectories,
    remoteProductionStorageInspected: false,
    notes: [
      "External URLs are recorded as origin plus pathname; query strings and fragments are removed.",
      "Private storage keys and inline media payloads are redacted rather than copied into the inventory.",
      "A missing local public path is a review item; it may be a runtime API URL, remote upload, or stale reference and must not be auto-deleted.",
    ],
  };
}
