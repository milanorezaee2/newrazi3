import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { collectMediaReferenceInventory } from "../scripts/migration/media-reference-inventory.mjs";
import { collectRouteBehaviorContract } from "../scripts/migration/route-behavior-contract.mjs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

test("legacy redirects, locale handling, filters, and middleware exclusions are pinned", () => {
  const contract = readJson("docs/routing-behavior-contract.json");
  assert.deepEqual(collectRouteBehaviorContract(), contract);
  assert.ok(contract.nextRedirects.some((entry) => entry.from === "/:locale/creators/join/:path*" && entry.status === 301));
  assert.ok(contract.middlewareBehavior.legacyLocalePrefixes.every((entry) => entry.status === 308));
  assert.equal(contract.middlewareBehavior.cleanPublicPaths.rootDestination, "/fa/portfolio");
  assert.equal(contract.middlewareBehavior.legacyFilters.length, 3);
  assert.ok(contract.middlewareBehavior.matcherExclusions[0].includes("api|og|_next|fonts|images"));
});

test("data-referenced media inventory resolves local public paths and redacts private values", () => {
  const contract = readJson("docs/media-reference-inventory.json");
  assert.deepEqual(collectMediaReferenceInventory(), contract);
  assert.ok(contract.inputSources.some((source) => source.label === "current-local-content"));
  for (const [label, file] of [["live-content-local-backup", "data/content.pre-vite-supabase.json"], ["deploy-content-local-backup", "data/deploy-content.pre-vite-supabase.json"]]) {
    assert.equal(contract.inputSources.some((source) => source.label === label), existsSync(file));
  }
  assert.ok(contract.references.length > 0);
  assert.ok(contract.references.some((entry) => entry.resolution === "resolved-in-public"));
  assert.ok(contract.references.every((entry) => !/[?&](?:token|key|secret|signature)=/i.test(entry.reference)));
  assert.ok(contract.references.every((entry) => entry.kind !== "private_storage_key" || entry.reference.startsWith("<redacted")));
  assert.equal(contract.remoteProductionStorageInspected, false);
  assert.ok(contract.workspaceRuntimeDirectories.every((entry) => entry.present === false));
});
