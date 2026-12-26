import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const host = "127.0.0.1";
const port = Number(process.argv[2] ?? 4189);
const root = resolve(process.argv[3] ?? "out");

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".yml": "text/plain; charset=utf-8",
};

const cache = new Map();

async function lookup(pathname) {
  const cached = cache.get(pathname);
  if (cached) return cached;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { status: 400, headers: {}, body: Buffer.alloc(0) };
  }
  if (decoded.includes("\0")) {
    return { status: 400, headers: {}, body: Buffer.alloc(0) };
  }

  const candidate = resolve(root, "." + decoded);
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    return { status: 403, headers: {}, body: Buffer.alloc(0) };
  }

  let file = candidate;
  try {
    const info = await stat(file);
    if (info.isDirectory()) {
      if (!pathname.endsWith("/")) {
        const redirect = {
          status: 301,
          redirectTo: pathname + "/",
          headers: {},
          body: Buffer.alloc(0),
        };
        cache.set(pathname, redirect);
        return redirect;
      }
      file = resolve(file, "index.html");
    }
    const body = await readFile(file);
    const headers = {
      "content-type":
        mimeTypes[extname(file).toLowerCase()] ?? "application/octet-stream",
      "content-length": String(body.length),
    };
    if (pathname.startsWith("/_next/static/")) {
      headers["cache-control"] = "public, max-age=31536000, immutable";
    } else if (pathname.startsWith("/logos/")) {
      headers["cache-control"] = "public, max-age=86400";
    }
    const entry = { status: 200, headers, body };
    cache.set(pathname, entry);
    return entry;
  } catch {
    const extension = extname(candidate).toLowerCase();
    if (!extension || extension === ".html") {
      try {
        const body = await readFile(resolve(root, "404.html"));
        return {
          status: 404,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "content-length": String(body.length),
          },
          body,
        };
      } catch {
        // Fall through to the plain 404 when the export has no 404 page.
      }
    }
    return {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
      body: Buffer.from("Not Found"),
    };
  }
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const rawUrl = req.url ?? "/";
  const queryStart = rawUrl.indexOf("?");
  const rawPath = queryStart === -1 ? rawUrl : rawUrl.slice(0, queryStart);
  const search = queryStart === -1 ? "" : rawUrl.slice(queryStart);
  const pathname = rawPath.replace(/^\/+/, "/");
  const entry = await lookup(pathname);
  const headers = entry.redirectTo
    ? { location: entry.redirectTo + search }
    : entry.headers;
  // Match production, including redaction of URLs in navigation history.
  res.setHeader("Referrer-Policy", "no-referrer");
  res.writeHead(entry.status, headers);
  if (req.method === "HEAD") res.end();
  else res.end(entry.body);
});

server.listen(port, host, 511);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
