import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectAdminContract } from "../scripts/migration/admin-contract.mjs";

const baseline = JSON.parse(readFileSync("docs/admin-panel-contract.json", "utf8"));

test("the migration preserves admin navigation, manager modules, and API contracts", () => {
  assert.deepEqual(collectAdminContract(), baseline);
});

test("all existing admin sections and protected content APIs are in the parity baseline", () => {
  assert.deepEqual(baseline.navItems.map((item) => item.id), [
    "dashboard", "intake", "education", "portfolios", "pages", "banners", "contact", "header", "footer", "seo",
  ]);
  assert.ok(baseline.componentFiles.includes("src/components/admin/AdminApp.tsx"));
  assert.ok(baseline.componentFiles.includes("src/components/admin/BannersManager.tsx"));
  assert.ok(baseline.componentFiles.includes("src/components/admin/PagesManager.tsx"));
  assert.ok(baseline.referencedEndpoints.includes("/api/admin/content"));
  assert.ok(baseline.serverEndpoints.some((endpoint) => endpoint.path === "/api/admin/content" && endpoint.methods.includes("GET")));
  assert.ok(baseline.serverEndpoints.some((endpoint) => endpoint.path === "/api/admin/content" && endpoint.methods.includes("PUT")));
  assert.ok(baseline.serverEndpoints.some((endpoint) => endpoint.path === "/api/admin/session"));
});
