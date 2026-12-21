import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { discoverViteApiRoutes, matchViteApiRoute, methodNames } from "./vite-api-routes.mjs";

const REQUEST_BODYLESS_METHODS = new Set(["GET", "HEAD"]);

function requestHeaders(incoming) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value) headers.append(name, item);
    else headers.set(name, value);
  }
  return headers;
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  for (const [name, value] of Object.entries(extraHeaders)) res.setHeader(name, value);
  res.end(JSON.stringify(payload));
}

async function writeResponse(nodeResponse, webResponse, method) {
  nodeResponse.statusCode = webResponse.status;
  for (const [name, value] of webResponse.headers) {
    if (name.toLowerCase() === "set-cookie") continue;
    nodeResponse.setHeader(name, value);
  }
  const cookies = webResponse.headers.getSetCookie?.() ?? [];
  if (cookies.length) nodeResponse.setHeader("set-cookie", cookies);
  if (method === "HEAD" || !webResponse.body) {
    nodeResponse.end();
    return;
  }
  await pipeline(Readable.fromWeb(webResponse.body), nodeResponse);
}

function createWebRequest(req, url, NextRequest) {
  const method = (req.method ?? "GET").toUpperCase();
  const body = REQUEST_BODYLESS_METHODS.has(method) ? undefined : Readable.toWeb(req);
  const init = {
    method,
    headers: requestHeaders(req),
    ...(body ? { body, duplex: "half" } : {}),
  };
  return new NextRequest(url, init);
}

/**
 * Executes existing API handler modules behind a Web Request/Response adapter.
 * Mutation-capable handlers are never mounted unless the server is explicitly
 * targeted at the host-verified Supabase staging project.
 */
export function createViteApiRuntime({ projectRoot, enabled = false } = {}) {
  const routes = discoverViteApiRoutes(projectRoot);
  return {
    name: "vite-api-runtime",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const requestUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
        if (!requestUrl.pathname.startsWith("/api/")) return next();
        if (!enabled) return sendJson(res, 404, { error: "preview_api_disabled" });

        const matched = matchViteApiRoute(requestUrl.pathname, routes);
        if (!matched || !matched.params) return sendJson(res, 404, { ok: false, error: "not_found" });

        const method = (req.method ?? "GET").toUpperCase();
        let handlerModule;
        try {
          handlerModule = await server.ssrLoadModule(matched.route.module);
        } catch {
          return sendJson(res, 500, { ok: false, error: "api_module_unavailable" });
        }
        let handler = handlerModule[method];
        if (!handler && method === "HEAD") handler = handlerModule.GET;
        if (typeof handler !== "function") {
          return sendJson(res, 405, { ok: false, error: "method_not_allowed" }, {
            allow: methodNames(handlerModule).join(", "),
          });
        }

        try {
          const [compat, contextModule, csrfModule, securityModule] = await Promise.all([
            server.ssrLoadModule("/../src/server/next-server-compat.ts"),
            server.ssrLoadModule("/../src/server/request-context.ts"),
            server.ssrLoadModule("/../src/lib/security/csrf.ts"),
            server.ssrLoadModule("/../src/lib/security/headers.ts"),
          ]);
          const request = createWebRequest(req, requestUrl, compat.NextRequest);
          const response = await contextModule.runWithRequestContext(request, () => handler(request, {
            params: Promise.resolve(matched.params),
          }));
          if (!(response instanceof Response)) throw new Error("invalid_api_response");
          csrfModule.ensureCsrfToken(request, response);
          securityModule.applySecurityHeaders(request, response);
          await writeResponse(res, response, method);
        } catch {
          if (!res.headersSent) sendJson(res, 500, { ok: false, error: "api_request_failed" });
          else res.destroy();
        }
      });
    },
  };
}
