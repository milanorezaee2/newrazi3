/**
 * بک‌اند محلی برای پیش‌نمایش و ویرایش در توسعه (npm run dev و npm run preview/start):
 * - هرگز در بیلد نهایی (`vite build` و پوشهٔ dist) چیزی اضافه نمی‌کند؛ فقط برای محیط توسعه است.
 * - اگر PHP نصب باشد (روی کامپیوتر شخصی یا داکر) از همان PHP طبیعی با SQLite موقت استفاده می‌کند.
 * - اگر در محیط بیلدر/کانتینری فقط Node نصب باشد و PHP نباشد، PHP 8.3 را از طریق WebAssembly اجرا می‌کند.
 * - داده‌ها فقط برای تست محلی در یک فایل موقت SQLite می‌مانند و api/config.php سایت روی هاست دست‌نخورده می‌ماند.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function findFileByName(dir, targetName) {
  if (!dir || !fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "extensions") continue;
      const found = findFileByName(full, targetName);
      if (found) return found;
    } else if (entry.name === targetName) {
      return full;
    }
  }
  return null;
}

function phpMultipartBootstrap() {
  return `<?php
$raw = file_get_contents('php://input');
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if ($raw && preg_match('/boundary=(.+)$/', $contentType, $m)) {
    $boundary = '--' . trim($m[1], '"');
    foreach (explode($boundary, $raw) as $part) {
        $part = ltrim($part, "\\r\\n");
        if ($part === '' || str_starts_with($part, '--')) continue;
        $p = strpos($part, "\\r\\n\\r\\n");
        if ($p === false) continue;
        $headersRaw = substr($part, 0, $p);
        $content = substr($part, $p + 4);
        if (str_ends_with($content, "\\r\\n")) $content = substr($content, 0, -2);
        if (!preg_match('/name="([^"]+)"/', $headersRaw, $nm)) continue;
        $name = $nm[1];
        if (preg_match('/filename="([^"]*)"/', $headersRaw, $fm) && $fm[1] !== '') {
            $ext = pathinfo($fm[1], PATHINFO_EXTENSION);
            $tmp = sys_get_temp_dir() . '/up_' . bin2hex(random_bytes(4)) . '.' . $ext;
            file_put_contents($tmp, $content);
            $mime = 'application/octet-stream';
            if (preg_match('/Content-Type:\\s*([^\\r\\n]+)/i', $headersRaw, $cm)) $mime = trim($cm[1]);
            $_FILES[$name] = ['name' => $fm[1], 'type' => $mime, 'size' => strlen($content), 'tmp_name' => $tmp, 'error' => UPLOAD_ERR_OK];
        } else {
            $_POST[$name] = $content;
        }
    }
}
require '/site/api/index.php';
`;
}

/* ─────────────────────────────────────────────────────────────
   روش اول: PHP طبیعی (`php -S`) وقتی باینری PHP روی سیستم موجود است
   ───────────────────────────────────────────────────────────── */
async function tryNativePhpServer(rootDir) {
  const probe = spawnSync("php", ["-r", "echo PHP_VERSION_ID;"], { encoding: "utf8", timeout: 6000 });
  if (probe.error || probe.status !== 0 || Number(String(probe.stdout || "").trim()) < 80000) return null;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rosie-php-dev-"));
  const sqlitePath = path.join(tmpDir, "dev.sqlite").replace(/\\/g, "/");
  const routerPath = path.join(tmpDir, "router.php");
  const apiIndex = path.join(rootDir, "api", "index.php").replace(/\\/g, "/");

  fs.writeFileSync(routerPath, `<?php
$p = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if ($p === '/api' || str_starts_with($p, '/api/') || $p === '/robots.txt' || $p === '/sitemap.xml') {
    require ${JSON.stringify(apiIndex)};
    return true;
}
http_response_code(404);
echo 'Not Found';
return true;
`);

  const port = await new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });

  const child = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", rootDir, routerPath], {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ROZIE_CONFIG_JSON: JSON.stringify({
        SQLITE_PATH: sqlitePath,
        EMAIL_LOGIN_TEST_MODE: true,
      }),
    },
  });
  child.stdout?.on("data", () => {});
  child.stderr?.on("data", (d) => {
    const s = String(d || "").trim();
    if (s && !s.includes("Accepted") && !s.includes("Closing")) console.error("[php-dev]", s.slice(0, 300));
  });

  // صبر تا سرور PHP آمادهٔ پاسخ شود (تا ۱۰ ثانیه)
  const start = Date.now();
  while (Date.now() - start < 10000) {
    const ok = await new Promise((resolve) => {
      const r = http.get({ host: "127.0.0.1", port, path: "/api/health", timeout: 1200 }, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      r.on("error", () => resolve(false));
      r.on("timeout", () => { r.destroy(); resolve(false); });
    });
    if (ok) {
      console.log(`[rosie dev] Local PHP backend ready (native php -S on 127.0.0.1:${port}, temporary SQLite database).`);
      return { port, cleanup: () => { try { child.kill("SIGTERM"); } catch {} } };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  try { child.kill("SIGKILL"); } catch {}
  return null;
}

/* ─────────────────────────────────────────────────────────────
   روش دوم: PHP 8.3 با WebAssembly درون Node (بدون نیاز به نصب PHP یا MySQL)
   ───────────────────────────────────────────────────────────── */
async function createWasmPhpBackend(rootDir) {
  const { getPHPLoaderModule } = await import("@php-wasm/node-8-3");
  const { loadPHPRuntime, PHP } = await import("@php-wasm/universal");

  const require = createRequire(import.meta.url);
  const pkgDir = path.dirname(require.resolve("@php-wasm/node-8-3/package.json"));

  let useJspi = false;
  try {
    const wf = await import("wasm-feature-detect");
    useJspi = Boolean(await wf.jspi());
  } catch {}

  const wasmPath =
    findFileByName(path.join(pkgDir, useJspi ? "jspi" : "asyncify"), "php_8_3.wasm") ||
    findFileByName(pkgDir, "php_8_3.wasm");
  if (!wasmPath) throw new Error("php_8_3.wasm binary not found in @php-wasm/node-8-3");

  const php = new PHP(await loadPHPRuntime(await getPHPLoaderModule(), {
    wasmBinary: fs.readFileSync(wasmPath),
  }));

  const syncedMtimes = new Map();
  function syncApiFiles(force = false) {
    const srcRoot = path.join(rootDir, "api");
    function walk(srcDir, dstDir) {
      php.mkdirTree(dstDir);
      for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
        const s = path.join(srcDir, ent.name);
        const d = dstDir + "/" + ent.name;
        if (ent.isDirectory()) {
          if (ent.name !== "storage") walk(s, d);
        } else {
          if (!/\.(php|json)$/i.test(ent.name)) continue;
          const mtime = fs.statSync(s).mtimeMs;
          if (!force && syncedMtimes.get(d) === mtime) continue;
          syncedMtimes.set(d, mtime);
          let content = fs.readFileSync(s);
          if (ent.name === "config.php") {
            content = Buffer.from(content.toString("utf8")
              .replace("'SQLITE_PATH' => '',", "'SQLITE_PATH' => '/site/rosie-dev.sqlite',")
              .replace("'EMAIL_LOGIN_TEST_MODE' => false,", "'EMAIL_LOGIN_TEST_MODE' => true,"));
          }
          try { php.writeFile(d, content); } catch { php.writeFile(d, new Uint8Array(content)); }
        }
      }
    }
    walk(srcRoot, "/site/api");
  }

  syncApiFiles(true);
  php.writeFile("/site/multipart_run.php", phpMultipartBootstrap());

  // پرس‌وجوی اولیه برای ساخت جدول‌ها و محتوای اولیه در پایگاه دادهٔ موقت
  await php.run({
    scriptPath: "/site/api/index.php",
    method: "GET",
    relativeUri: "/api/health",
    protocol: "http",
    body: new Uint8Array(0),
    env: { TZ: "UTC" },
    $_SERVER: { REQUEST_URI: "/api/health", REQUEST_METHOD: "GET", HTTP_HOST: "localhost" },
  }).catch(() => {});

  console.log("[rosie dev] Local PHP 8.3 backend ready (PHP-WASM + temporary SQLite — works without native PHP/MySQL).");

  let queue = Promise.resolve();
  return {
    async runRequest(req) {
      const chunks = [];
      for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const bodyBuf = Buffer.concat(chunks);
      const method = (req.method || "GET").toUpperCase();
      const contentType = String(req.headers["content-type"] || "");
      const isMultipart = contentType.toLowerCase().startsWith("multipart/form-data");
      const u = new URL(req.url || "/", "http://localhost");
      const qs = u.search.replace(/^\?/, "");
      const host = req.headers.host || "localhost";
      const hostOnly = host.split(":")[0].toLowerCase();

      const headers = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (v === undefined) continue;
        const title = k.replace(/(?:^|-)([a-z])/g, (_, c) => c.toUpperCase());
        headers[title] = Array.isArray(v) ? v.join(", ") : String(v);
      }

      const task = queue.then(() => {
        syncApiFiles(false);
        const opts = {
          scriptPath: isMultipart ? "/site/multipart_run.php" : "/site/api/index.php",
          method,
          relativeUri: u.pathname + u.search,
          protocol: "http",
          headers: {
            ...headers,
            Host: host,
            ...(contentType ? { "Content-Type": contentType } : {}),
            ...(req.headers.cookie ? { Cookie: String(req.headers.cookie) } : {}),
          },
          body: new Uint8Array(bodyBuf),
          env: { TZ: "UTC" },
          $_SERVER: {
            REQUEST_URI: u.pathname + u.search,
            QUERY_STRING: qs,
            REQUEST_METHOD: method,
            HTTP_HOST: host,
            SERVER_NAME: hostOnly,
            SERVER_PORT: host.includes(":") ? host.split(":")[1] : "80",
            REQUEST_SCHEME: "http",
            HTTP_COOKIE: String(req.headers.cookie || ""),
            CONTENT_TYPE: contentType,
            HTTP_CONTENT_TYPE: contentType,
            CONTENT_LENGTH: String(bodyBuf.length),
            HTTP_ORIGIN: String(req.headers.origin || ""),
            HTTP_REFERER: String(req.headers.referer || ""),
            HTTP_IF_MATCH: String(req.headers["if-match"] || ""),
            HTTP_IF_NONE_MATCH: String(req.headers["if-none-match"] || ""),
            HTTP_X_CSRF_TOKEN: String(req.headers["x-csrf-token"] || ""),
            HTTP_SEC_FETCH_SITE: String(req.headers["sec-fetch-site"] || "same-origin"),
            HTTP_RANGE: String(req.headers.range || ""),
            REMOTE_ADDR: "127.0.0.1",
            DOCUMENT_ROOT: "/site",
            SCRIPT_FILENAME: isMultipart ? "/site/multipart_run.php" : "/site/api/index.php",
            PHP_SELF: "/api/index.php",
          },
        };
        return php.run(opts).catch((err) => {
          if (err && err.response) return err.response;
          throw err;
        });
      });
      queue = task.then(() => {}, () => {});
      const out = await task;
      const hdrs = {};
      for (const [k, v] of Object.entries(out.headers || {})) {
        const lk = k.toLowerCase();
        if (lk === "content-encoding" || lk === "transfer-encoding" || lk === "content-length") continue;
        hdrs[k] = v;
      }
      const bytes = out.bytes && out.bytes.length !== undefined
        ? Buffer.from(out.bytes.buffer || out.bytes, out.bytes.byteOffset || 0, out.bytes.byteLength || out.bytes.length || 0)
        : Buffer.from(out.text || "", "utf8");
      return { status: out.httpStatusCode || out.status || 200, headers: hdrs, body: bytes };
    },
  };
}

function attachMiddleware(server, backendRef) {
  const handler = (req, res, next) => {
    const rawUrl = req.url || "";
    const p = rawUrl.split("?")[0];
    const isBackend = p === "/api" || p.startsWith("/api/") || p === "/robots.txt" || p === "/sitemap.xml";
    if (!isBackend) return next();

    backendRef.promise.then(async (backend) => {
      if (!backend) {
        res.writeHead(503, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "local_php_unavailable" }));
        return;
      }
      if (backend.runRequest) {
        const out = await backend.runRequest(req);
        if (req.method === "HEAD") {
          const clean = { ...out.headers };
          res.writeHead(out.status, clean);
          res.end();
          return;
        }
        res.writeHead(out.status, out.headers);
        res.end(out.body);
      } else if (backend.proxy) {
        backend.proxy(req, res);
      }
    }).catch((err) => {
      console.error("[rosie dev] PHP request error:", err?.message || err);
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: "dev_php_error" }));
    });
  };
  server.middlewares.use(handler);
}

export function phpBackendDevPlugin() {
  const rootDir = path.resolve(projectRoot);
  const ref = { promise: null, instance: null };

  const startBackend = () => {
    if (ref.promise) return ref.promise;
    ref.promise = (async () => {
      try {
        const nativePhp = await tryNativePhpServer(rootDir);
        if (nativePhp) {
          const proxy = (req, res) => {
            const preq = http.request({
              host: "127.0.0.1",
              port: nativePhp.port,
              path: req.url,
              method: req.method,
              headers: { ...req.headers, host: req.headers.host || `127.0.0.1:${nativePhp.port}` },
            }, (pres) => {
              res.writeHead(pres.statusCode || 500, pres.headers || {});
              pres.pipe(res);
            });
            preq.on("error", () => {
              if (!res.headersSent) res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ ok: false, error: "php_proxy_error" }));
            });
            req.pipe(preq);
          };
          return { proxy, cleanup: nativePhp.cleanup };
        }
      } catch (err) {
        console.warn("[rosie dev] Native PHP fallback failed, trying PHP-WASM:", err?.message || err);
      }
      try {
        const w = await createWasmPhpBackend(rootDir);
        return w;
      } catch (err) {
        console.error("[rosie dev] Could not start local PHP-WASM backend:", err?.message || err);
        return null;
      }
    })();
    return ref.promise;
  };

  return {
    name: "rosie-local-php-for-dev-and-preview",
    configureServer(server) {
      attachMiddleware(server, ref);
      startBackend().then((b) => { ref.instance = b; });
      server.httpServer?.on("close", () => {
        if (ref.instance && ref.instance.cleanup) ref.instance.cleanup();
      });
    },
    configurePreviewServer(server) {
      attachMiddleware(server, ref);
      startBackend().then((b) => { ref.instance = b; });
      server.httpServer?.on("close", () => {
        if (ref.instance && ref.instance.cleanup) ref.instance.cleanup();
      });
    },
  };
}
