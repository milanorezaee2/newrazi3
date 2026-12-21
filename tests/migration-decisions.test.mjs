import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const decisions = readFileSync("docs/MIGRATION-ARCHITECTURE-DECISIONS.md", "utf8");
const migrationPlan = readFileSync("docs/STACK-MIGRATION.md", "utf8");

test("owner-approved architecture choices are recorded as release constraints", () => {
  assert.match(decisions, /same-origin gateway\/rewrite/);
  assert.match(decisions, /keep Next SSR while the backend migrates/);
  assert.match(decisions, /preserve the existing WebRTC viewer\/broadcast behavior/);
  assert.match(decisions, /current process-local room map is not a production-scale target/);
  assert.match(decisions, /Do not dual-write old and new production stores/);
  assert.match(decisions, /service-role value in `VITE_\*`/);
  assert.match(migrationPlan, /same-origin API gateway, keep Next SSR until SEO-equivalent replacement is proven/);
});
