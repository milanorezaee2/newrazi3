import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { normalizeSeedContent, publicSiteContent } from "../scripts/public-content.mjs";
import { publicSeedPlugin } from "../scripts/public-seed-plugin.mjs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const contentEnvelope = readJson("api/seed/content.json");
const defaultsBundle = readJson("api/seed/site-defaults.json");
const seed = normalizeSeedContent(contentEnvelope, defaultsBundle);
const plain = (value) => JSON.parse(JSON.stringify(value));

function loadTypeScriptProjection() {
  const source = readFileSync("src/lib/artist/public-profile.ts", "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  new Function("exports", compiled)(exports);
  return exports;
}

test("public content redacts private artist, file, and server configuration fields", () => {
  const before = JSON.stringify(contentEnvelope);
  const safe = publicSiteContent(seed);
  const serialized = JSON.stringify(safe);

  for (const privateValue of ["farahmand.arch@gmail.com", "09123456789", "inq-101", "clientEmail", "inquiries"]) {
    assert.ok(!serialized.includes(privateValue), `public projection excludes ${privateValue}`);
  }
  assert.equal(safe.artists.length, 5);
  assert.equal(safe.artists[1].followers, 12800, "public metrics remain unchanged");
  for (const artist of safe.artists) {
    for (const privateField of ["userId", "signupPhone", "revenueSharePct", "licenseType", "subscription", "inquiries"]) {
      assert.ok(!(privateField in artist), `${artist.id} excludes ${privateField}`);
    }
  }
  assert.ok(!("financialConfig" in safe));
  assert.ok(!("payment" in safe));
  assert.equal(JSON.stringify(contentEnvelope), before, "the admin seed is not mutated");
});

test("private media keys never leave the public projection", () => {
  const input = structuredClone(seed);
  input.library = [{
    id: "book-1", slug: "book-1", title: { fa: "کتاب", en: "Book" },
    description: { fa: "", en: "" }, format: "PDF", ext: "pdf", sizeBytes: 10,
    storageKey: "private/library/secret.pdf", fileName: "book.pdf", published: true, order: 1, createdAt: "2026-01-01",
  }];
  input.education[0].videoFiles = [{
    id: "video-1", title: { fa: "ویدیو", en: "Video" }, url: "https://private.example/file",
    storageKey: "private/academy/videos/secret.mp4", uploadedAt: "2026-01-01",
  }];
  const safe = publicSiteContent(input);
  assert.equal(safe.library[0].storageKey, "server-protected");
  assert.ok(!JSON.stringify(safe).includes("private/library/secret.pdf"));
  assert.ok(!JSON.stringify(safe).includes("private/academy/videos/secret.mp4"));
  assert.equal(safe.education[0].videoFiles[0].url, "/api/academy/videos/video-1");
});

test("TypeScript and build-time public projections stay equivalent", () => {
  const typescript = loadTypeScriptProjection();
  assert.deepEqual(plain(typescript.publicSiteContent(seed)), plain(publicSiteContent(seed)));
});

test("the Vite fallback module contains only the sanitized seed", () => {
  const plugin = publicSeedPlugin();
  const id = plugin.resolveId("virtual:rosie-public-seed");
  const code = plugin.load.call({ addWatchFile() {} }, id);
  assert.ok(!code.includes("farahmand.arch@gmail.com"));
  assert.ok(!code.includes("inq-101"));
  assert.ok(!code.includes("clientEmail"));
  assert.ok(code.includes("artist-razieh-khairipour"));
});
