import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * ── The content baked into a deploy ──────────────────────────────────────────
 *
 * A panel save needs somewhere durable to land. On a host with a persistent
 * disk (a VPS, a container with a volume) that is `data/content.json`; on a
 * serverless host it is Upstash Redis. Neither exists on a plain Netlify deploy
 * — the function's filesystem is a fresh copy of the build output for every
 * request.
 *
 * So the build bakes the repository's content into the bundle as
 * `data/content.json`: `scripts/prepare-deploy.mjs` writes it before
 * `next build`, file tracing carries it into the deploy, and this module reads
 * it once per process. The site therefore shows the studio's real work, and the
 * panel reports honestly that new edits need Redis.
 */
const BAKED = path.join(process.cwd(), "data", "content.json");

let cached: string | null | undefined;

export const contentOverride = {
  readable(): boolean {
    return true;
  },
  /** The baked envelope, or null when the deploy carries none. */
  async read(): Promise<string | null> {
    if (cached === undefined) {
      cached = await readFile(BAKED, "utf8").catch(() => null);
    }
    return cached;
  },
  writable(): boolean {
    return false;
  },
};
