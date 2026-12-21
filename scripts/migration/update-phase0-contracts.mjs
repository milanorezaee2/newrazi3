import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { collectRouteBehaviorContract } from "./route-behavior-contract.mjs";
import { collectMediaReferenceInventory } from "./media-reference-inventory.mjs";

const root = resolve(process.cwd());
const outputs = [
  ["docs/routing-behavior-contract.json", collectRouteBehaviorContract()],
  ["docs/media-reference-inventory.json", collectMediaReferenceInventory()],
];
for (const [path, value] of outputs) {
  writeFileSync(resolve(root, path), `${JSON.stringify(value, null, 2)}\n`);
  console.log(`Updated ${path}`);
}
