import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(process.cwd());
const port = Number(process.env.PORT || 8080);
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};
const textAssets = new Set([".css", ".html", ".js", ".json", ".svg", ".webmanifest"]);

createServer((request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname); }
  catch { response.writeHead(400).end("Invalid address"); return; }
  let file = resolve(root, "." + pathname.replaceAll("\\", "/"));
  const pathFromRoot = relative(root, file);

  if (isAbsolute(pathFromRoot) || pathFromRoot === ".." || pathFromRoot.startsWith(`..${sep}`) || !existsSync(file)) {
    response.writeHead(404).end("Not found");
    return;
  }
  if (statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file) || !statSync(file).isFile()) { response.writeHead(404).end("Not found"); return; }
  const extension = extname(file);
  const size = statSync(file).size;
  const headers = { "Content-Type": types[extension] || "application/octet-stream", "Content-Length": size };
  const acceptsGzip = (request.headers["accept-encoding"] || "").split(",").some(value =>
    /^gzip(?:;\s*q=(?!0(?:\.0+)?\s*$)[\d.]+)?\s*$/i.test(value.trim()));
  const compressed = textAssets.has(extension) && acceptsGzip && size >= 1024;
  if (textAssets.has(extension)) headers.Vary = "Accept-Encoding";
  if (compressed) {
    headers["Content-Encoding"] = "gzip";
    delete headers["Content-Length"];
  }
  let options, status = 200;
  if (extension === ".mp4") {
    headers["Accept-Ranges"] = "bytes";
    if (request.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
      const start = range?.[1] ? Number(range[1]) : Math.max(0, size - Number(range?.[2]));
      const end = range?.[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (!range || (!range[1] && !range[2]) || !Number.isSafeInteger(start) || start > end) {
        response.writeHead(416, { "Content-Range": `bytes */${size}` }).end(); return;
      }
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
      headers["Content-Length"] = end - start + 1;
      options = { start, end };
    }
  }
  response.writeHead(status, headers);
  if (request.method === "HEAD") response.end();
  else {
    const stream = createReadStream(file, options);
    if (compressed) stream.pipe(createGzip()).pipe(response);
    else stream.pipe(response);
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Wrap World is running at http://localhost:${port}`);
});
