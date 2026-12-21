import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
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
  const actual = collectMediaReferenceInventory();
  const localBackupPaths = [
    "data/content.pre-vite-supabase.json",
    "data/deploy-content.pre-vite-supabase.json",
  ];
  if (localBackupPaths.every(existsSync)) {
    // The complete pinned inventory includes ignored local backups when the owner has supplied them.
    assert.deepEqual(actual, contract);
    assert.ok(contract.inputSources.some((source) => source.label === "live-content-local-backup"));
    assert.ok(contract.inputSources.some((source) => source.label === "deploy-content-local-backup"));
  } else {
    // Those backups are intentionally not committed. In a clean checkout, still
    // verify the reproducible tracked-deploy slice rather than failing on data
    // that is unavailable to CI or a fresh migration workspace.
    const tracked = (inventory) => ({
      source: inventory.inputSources.filter((entry) => entry.label === "tracked-deploy-content"),
      references: inventory.references.filter((entry) => entry.source === "tracked-deploy-content"),
    });
    assert.deepEqual(tracked(actual), tracked(contract));
  }
  assert.ok(actual.references.length > 0);
  assert.ok(actual.references.some((entry) => entry.resolution === "resolved-in-public"));
  assert.ok(actual.references.every((entry) => !/[?&](?:token|key|secret|signature)=/i.test(entry.reference)));
  assert.ok(actual.references.every((entry) => entry.kind !== "private_storage_key" || entry.reference.startsWith("<redacted")));
  assert.equal(actual.remoteProductionStorageInspected, false);
  assert.ok(actual.workspaceRuntimeDirectories.every((entry) => entry.present === false));
});
