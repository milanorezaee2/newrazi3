import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectMediaContract } from "../scripts/migration/media-contract.mjs";

const baseline = JSON.parse(readFileSync("docs/media-contract.json", "utf8"));

test("public asset filenames, sizes, and bytes remain unchanged during framework migration", () => {
  assert.deepEqual(collectMediaContract(), baseline);
});
