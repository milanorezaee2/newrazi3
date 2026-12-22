import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const digest = (value) => createHash("sha256").update(value).digest("hex");
const contentDigest = (data) => createHash("sha1").update(JSON.stringify(data, null, 2)).digest("hex").slice(0, 16);
const contentSources = [
  { source: "data/content.json", backup: "data/content.pre-vite-supabase.json" },
  { source: "deploy/content.json", backup: "data/deploy-content.pre-vite-supabase.json" },
].map(({ source, backup }) => {
  const sourcePath = path.join(root, source);
  const backupPath = path.join(root, backup);
  if (!existsSync(sourcePath)) throw new Error(`Missing migration source: ${source}`);
  const sourceRaw = readFileSync(sourcePath);
  const envelope = JSON.parse(sourceRaw.toString("utf8"));
  const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : envelope;
  const etagValid = typeof envelope?.etag !== "string" || envelope.etag === contentDigest(data);
  if (!etagValid) throw new Error(`ETag does not match content: ${source}`);
  const backupPresent = existsSync(backupPath);
  if (backupPresent && !sourceRaw.equals(readFileSync(backupPath))) {
    throw new Error(`Backup differs from source: ${source}`);
  }
  return {
    source,
    backup,
    backupPresent,
    bytes: sourceRaw.length,
    sha256: digest(sourceRaw),
    etag: typeof envelope?.etag === "string" ? envelope.etag : null,
    etagValid,
    collectionCounts: Object.fromEntries(
      Object.entries(data).filter(([, value]) => Array.isArray(value)).map(([key, value]) => [key, value.length]),
    ),
  };
});

const assetManifestPath = path.join(root, "docs/media-contract.json");
const assetManifest = JSON.parse(readFileSync(assetManifestPath, "utf8"));
const localUploadDirectories = ["data/objects", "data/private", "data/uploads", "public/images/uploads"].map((directory) => {
  const absolute = path.join(root, directory);
  return {
    path: directory,
    exists: existsSync(absolute),
    files: existsSync(absolute) ? countFiles(readdirSync, absolute) : 0,
  };
});

function countFiles(readDir, directory) {
  return readDir(directory, { withFileTypes: true }).reduce((total, entry) => {
    const child = path.join(directory, entry.name);
    return total + (entry.isDirectory() ? countFiles(readDir, child) : entry.isFile() ? 1 : 0);
  }, 0);
}

const manifest = {
  scope: "pre-migration local backup audit; no source files are modified",
  contentSources,
  publicAssets: {
    count: assetManifest.length,
    manifest: "docs/media-contract.json",
    manifestSha256: digest(readFileSync(assetManifestPath)),
  },
  localUploadDirectories,
  remoteStores: {
    upstashConfigured: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
    marketplaceObjectStorageConfigured: Boolean(
      process.env.MARKETPLACE_S3_ENDPOINT
      && process.env.MARKETPLACE_S3_BUCKET
      && process.env.MARKETPLACE_S3_ACCESS_KEY_ID
      && process.env.MARKETPLACE_S3_SECRET_ACCESS_KEY,
    ),
  },
};

writeFileSync(path.join(root, "docs/migration-backup-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log("Backup manifest created; only hashes, counts, and configuration-presence flags were recorded.");
