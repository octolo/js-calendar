import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const root = resolve(import.meta.dirname, "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".md": "text/plain; charset=utf-8",
};
export function serve(port = 0) {
  return new Promise((ok, fail) => {
    const server = createServer(async (req, res) => {
      try {
        const path = decodeURIComponent(
          new URL(req.url, "http://localhost").pathname,
        );
        const relative =
          path === "/"
            ? "packages/builder/presets/index.html"
            : path.replace(/^\/+/, "");
        const file = resolve(root, relative);
        if (
          !file.startsWith(root + sep) ||
          !["packages", "examples", "docs"].includes(relative.split("/")[0])
        ) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
        const data = await readFile(file);
        res.writeHead(200, {
          "Content-Type": types[extname(file)] ?? "application/octet-stream",
          "Cache-Control": "no-store",
        });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });
    server.on("error", fail);
    server.listen(port, "127.0.0.1", () => ok(server));
  });
}
if (process.argv[1] === import.meta.filename) {
  const server = await serve(Number(process.env.PORT ?? 4173));
  console.log("Octolo Calendar: http://127.0.0.1:" + server.address().port);
}
