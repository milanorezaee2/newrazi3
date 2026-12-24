import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeSeedContent, publicSiteContent } from "./public-content.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const virtualId = "virtual:rosie-public-seed";
const resolvedId = `\0${virtualId}`;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * Expose only a sanitized seed as a virtual browser module. The raw seed stays
 * on the server (and in the PHP admin store); it is never imported by React.
 */
export function publicSeedPlugin() {
  return {
    name: "rosie-public-seed",
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      const contentFile = path.join(projectRoot, "api", "seed", "content.json");
      const defaultsFile = path.join(projectRoot, "api", "seed", "site-defaults.json");
      this.addWatchFile(contentFile);
      this.addWatchFile(defaultsFile);
      const site = normalizeSeedContent(readJson(contentFile), readJson(defaultsFile));
      const safe = publicSiteContent(site);
      // Escape the two JavaScript line separators as well as ordinary JSON.
      const serialized = JSON.stringify(safe)
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
      return `export default ${serialized};`;
    },
  };
}
