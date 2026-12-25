import { lstat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types: Record<string, string> = {
  ".html": "text/html; charset=UTF-8",
  ".js": "text/javascript; charset=UTF-8",
  ".css": "text/css; charset=UTF-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".ico": "image/x-icon",
};

/** What sendWebUIFile answers for anything but a regular file of an alternative WebUI. */
const refused = () => new Response("Unacceptable file type, only regular file is allowed.", { status: 500 });

/** A file of the alternative WebUI, the way qBittorrent sends it (sendWebUIFile in webapplication.cpp). */
export async function serveStatic(dir: string, pathname: string): Promise<Response> {
  const rel = normalize(decodeURIComponent(pathname === "/" ? "/index.html" : pathname));
  const file = join(dir, rel);
  if (!file.startsWith(dir)) return new Response("Bad Request", { status: 400 });
  try {
    const info = await lstat(file);
    if (info.isSymbolicLink() || !info.isFile()) return refused();
  } catch {
    return refused();
  }
  const ext = extname(file);
  // images for a week, JS and CSS for 12 h, everything else not at all (getCachingInterval)
  const type = types[ext] ?? "application/octet-stream";
  const cache = type.startsWith("image/")
    ? "private, max-age=604800"
    : ext === ".js" || ext === ".css"
      ? "private, max-age=43200"
      : "no-store";
  return new Response(Bun.file(file), {
    headers: { "content-type": type, "cache-control": cache },
  });
}
