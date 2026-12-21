import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import net from "node:net";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const projectRef = process.env.SUPABASE_STAGING_PROJECT_REF?.trim();
const stagingUrl = process.env.SUPABASE_STAGING_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_STAGING_SERVICE_ROLE_KEY?.trim();

function fail(message) {
  console.error(`Staging app smoke test stopped: ${message}`);
  process.exit(1);
}

if (process.env.SUPABASE_MIGRATION_TARGET !== "staging" || !projectRef || !stagingUrl || !serviceRoleKey) {
  fail("configure the staging target, project ref, URL, and service-role key in the staging environment");
}
let parsedUrl;
try {
  parsedUrl = new URL(stagingUrl);
} catch {
  fail("staging URL is invalid");
}
if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== `${projectRef}.supabase.co`
  || parsedUrl.port || parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash
  || parsedUrl.username || parsedUrl.password) {
  fail("staging URL does not match the configured staging project ref");
}

function availablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("ephemeral_port_unavailable"));
      const { port } = address;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

const port = await availablePort();
const origin = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: root,
  env: {
    ...process.env,
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    NEXT_TELEMETRY_DISABLED: "1",
    SUPABASE_URL: stagingUrl,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    SUPABASE_TARGET_ENV: "staging",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let childOutput = "";
const keepTail = (chunk) => {
  childOutput = `${childOutput}${chunk}`.slice(-8000);
};
child.stdout.setEncoding("utf8").on("data", keepTail);
child.stderr.setEncoding("utf8").on("data", keepTail);

function safeTail() {
  return childOutput
    .split(serviceRoleKey).join("[secret redacted]")
    .split(stagingUrl).join("[staging URL redacted]")
    .split("\n").slice(-12).join("\n");
}

async function get(pathname) {
  return fetch(`${origin}${pathname}`, { redirect: "follow", signal: AbortSignal.timeout(10_000) });
}

try {
  let health = null;
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (child.exitCode !== null) throw new Error("next_dev_server_exited");
    try {
      health = await get("/api/health");
      if (health.ok) break;
    } catch {
      // Wait for Next.js to finish compiling its first request.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  if (!health?.ok) throw new Error("next_dev_server_not_ready");

  const healthBody = await health.json();
  if (healthBody?.storage?.backend !== "supabase" || healthBody?.storage?.writable !== true
    || healthBody?.storage?.persistent !== true) {
    throw new Error("next_app_did_not_select_persistent_staging_supabase");
  }

  // This known public case-study route forces the Next server to read content
  // through the configured staging adapter. It is GET-only and does not mutate state.
  const page = await get("/portfolio/penthouse-elaheye");
  if (page.status !== 200) throw new Error(`staging_portfolio_page_http_${page.status}`);
  const html = await page.text();
  if (!html.includes("penthouse-elaheye")) throw new Error("staging_portfolio_content_not_rendered");

  console.log(JSON.stringify({
    mode: "read-only Next.js staging smoke test",
    selectedBackend: healthBody.storage.backend,
    writable: healthBody.storage.writable,
    portfolioPageStatus: page.status,
    expectedPortfolioRendered: true,
    writesPerformed: 0,
  }, null, 2));
} catch (error) {
  console.error(`Staging app smoke test failed: ${error instanceof Error ? error.message : "unknown_error"}`);
  const tail = safeTail();
  if (tail) console.error(tail);
  process.exitCode = 1;
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    const timer = setTimeout(resolve, 5_000);
    child.once("exit", () => { clearTimeout(timer); resolve(); });
  });
  if (child.exitCode === null) child.kill("SIGKILL");
}
