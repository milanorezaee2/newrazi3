import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectRouteContract } from "../scripts/migration/route-contract.mjs";

const baseline = JSON.parse(readFileSync("docs/route-contract.json", "utf8"));

test("the framework migration preserves every existing page, API and metadata route", () => {
  assert.deepEqual(collectRouteContract(), baseline);
});

test("the route contract includes the public pages, admin panel, and all API endpoints", () => {
  const pages = baseline.filter((route) => route.kind === "page");
  const apis = baseline.filter((route) => route.kind === "api");
  const admin = pages.filter((route) => route.path.startsWith("/admin/"));

  assert.ok(pages.some((route) => route.path === "/portfolio"));
  assert.ok(pages.some((route) => route.path === "/academy"));
  assert.ok(pages.some((route) => route.path === "/admin/:locale"));
  assert.ok(pages.some((route) => route.path === "/admin/:locale/login"));
  assert.ok(apis.some((route) => route.path === "/api/admin/content" && route.methods.includes("GET")));
  assert.ok(apis.some((route) => route.path === "/api/admin/content" && route.methods.includes("PUT")));
  assert.ok(apis.some((route) => route.path === "/api/auth/google/callback"));
  assert.ok(admin.length >= 2, "admin shell and login routes remain accounted for");
  assert.equal(apis.filter((route) => route.path.startsWith("/api/")).length, 29);
});
