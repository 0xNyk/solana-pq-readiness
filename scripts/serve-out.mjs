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
  let cached = cache.get(pathname);
  if (cached) return cached;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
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
        cached = {
          status: 301,
          headers: { location: pathname + "/" },
          body: Buffer.alloc(0),
        };
        cache.set(pathname, cached);
        return cached;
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
    cached = { status: 200, headers, body };
  } catch {
    cached = {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
      body: Buffer.from("Not Found"),
    };
  }
  cache.set(pathname, cached);
  return cached;
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const pathname = (req.url ?? "/").split("?", 1)[0];
  const entry = await lookup(pathname);
  res.writeHead(entry.status, entry.headers);
  if (req.method === "HEAD") res.end();
  else res.end(entry.body);
});

server.listen(port, host, 511);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
