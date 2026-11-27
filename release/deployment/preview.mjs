import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, relative, isAbsolute, sep } from "node:path";

const root = resolve(import.meta.dirname, "../../dist");
const mount = "/Wrap-World";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const port = Number(process.env.WRAP_PREVIEW_PORT || 8081);
createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, "http://localhost");
    if (pathname === mount) { response.writeHead(308, { Location: mount + "/" }).end(); return; }
    const asset = decodeURIComponent(pathname.startsWith(mount + "/") ? pathname.slice(mount.length) : pathname);
    const file = resolve(root, "." + (asset.endsWith("/") ? asset + "index.html" : asset));
    const inside = relative(root, file);
    if (inside === ".." || inside.startsWith(".." + sep) || isAbsolute(inside)) { response.writeHead(404).end(); return; }
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`Production preview at http://localhost:${port}/ and ${mount}/`));
