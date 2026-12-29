import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export interface ServeGalleryOptions {
  root: string;
  host?: string;
  port?: number;
  production?: boolean;
}

export interface GalleryServer {
  server: Server;
  url: string;
  close(): Promise<void>;
}

const IMMUTABLE_EXTENSIONS = new Set([".js", ".css", ".ttf", ".otf", ".woff", ".woff2", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);

function resolveFile(root: string, pathname: string): string | null {
  const decoded = decodeURIComponent(pathname);
  const file = normalize(join(root, decoded));
  if (file !== root && !file.startsWith(root + sep)) return null;
  if (!existsSync(file)) return null;
  if (statSync(file).isDirectory()) {
    const index = join(file, "index.html");
    return existsSync(index) ? index : null;
  }
  return file;
}

function cacheControlFor(file: string, production: boolean): string {
  if (!production) return "no-store";
  if (IMMUTABLE_EXTENSIONS.has(extname(file).toLowerCase())) {
    return "public, max-age=31536000, immutable";
  }
  return "no-cache";
}

export async function serveGallery(options: ServeGalleryOptions): Promise<GalleryServer> {
  const root = resolve(options.root);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`Gallery output not found: ${root}`);
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 4173;
  const production = options.production ?? false;
  const server = createServer((req, res) => {
    try {
      const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
      const file = resolveFile(root, pathname);
      if (!file) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
        return;
      }
      const body = readFileSync(file);
      const cacheControl = cacheControlFor(file, production);
      const etag = `"${createHash("sha256").update(body).digest("hex").slice(0, 16)}"`;
      if (production && req.headers["if-none-match"] === etag) {
        res.writeHead(304, { ETag: etag, "Cache-Control": cacheControl });
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": cacheControl,
        ETag: etag,
        "Content-Length": body.byteLength,
      });
      res.end(body);
    } catch (error) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end(error instanceof Error ? error.message : String(error));
    }
  });
  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolveListen);
  });
  const address = server.address();
  const actualPort = address && typeof address === "object" ? address.port : port;
  return {
    server,
    url: `http://${host}:${actualPort}/`,
    close: () => new Promise<void>((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose())),
  };
}
