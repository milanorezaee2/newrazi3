import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isContentPagePath, isKnownPreviewRoute, resolvePreviewRedirect } from "./route-status.mjs";

function parseRequestUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url, "http://vite.local");
    return { pathname: decodeURIComponent(parsed.pathname), search: parsed.search };
  } catch {
    return null;
  }
}

function sendRedirect(res, redirect) {
  res.statusCode = redirect.status;
  res.setHeader("Location", `${redirect.pathname}${redirect.search}`);
  res.end();
}

/** Serve exact public URL redirects and prevent invalid content URLs from falling through as 200s. */
export function createPreviewApiBlocker({ projectRoot, previewSnapshot }) {
  return {
    name: "preview-api-and-route-guard",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const requestUrl = parseRequestUrl(req.url);
        if (!requestUrl) return next();
        const { pathname, search } = requestUrl;
        const redirect = resolvePreviewRedirect(pathname, search);
        if (redirect) return sendRedirect(res, redirect);
        if (/^\/api(?:\/|$)/.test(pathname)) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: "preview_api_disabled" }));
          return;
        }
        if (isContentPagePath(pathname) && !isKnownPreviewRoute(pathname, previewSnapshot)) {
          const template = readFileSync(path.join(projectRoot, "migration/index.html"), "utf8");
          const html = await server.transformIndexHtml(pathname, template);
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const requestUrl = parseRequestUrl(req.url);
        if (!requestUrl) return next();
        const { pathname, search } = requestUrl;
        const redirect = resolvePreviewRedirect(pathname, search);
        if (redirect) return sendRedirect(res, redirect);
        if (/^\/api(?:\/|$)/.test(pathname)) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: "preview_api_disabled" }));
          return;
        }
        if (isContentPagePath(pathname) && !isKnownPreviewRoute(pathname, previewSnapshot)) {
          const html = readFileSync(path.join(projectRoot, "dist/migration/404.html"), "utf8");
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
          return;
        }
        if (isKnownPreviewRoute(pathname, previewSnapshot)) {
          const segments = pathname.split("/").filter(Boolean);
          const output = path.join(projectRoot, "dist/migration", ...segments, "index.html");
          if (existsSync(output)) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(readFileSync(output, "utf8"));
            return;
          }
        }
        next();
      });
    },
  };
}
