import { resolve } from "node:path";
import { createMockApi } from "./mock-api";
import { serveStatic } from "./static";

/**
 * Runs the mock qBittorrent API.
 *
 *   bun dev/mock-server.ts                       API only, for `vite` (which proxies /api)
 *   bun dev/mock-server.ts --static dist/public  also serves the build, like qBittorrent's
 *                                                alternative WebUI: no SPA fallback, unknown
 *                                                paths are a 500, symlinks are refused
 *
 * Environment: MOCK_PORT (8899), MOCK_AUTH=1 (require admin / adminadmin), MOCK_FROZEN=1.
 */

const args = process.argv.slice(2);
const staticIndex = args.indexOf("--static");
const staticDir = staticIndex >= 0 ? resolve(args[staticIndex + 1] ?? "dist/public") : undefined;
const port = Number(process.env.MOCK_PORT ?? 8899);

const mock = createMockApi({
  auth: process.env.MOCK_AUTH === "1",
  frozen: process.env.MOCK_FROZEN === "1",
});
setInterval(() => mock.tick(), 1000);

Bun.serve({
  port,
  async fetch(req) {
    const res = await mock.handle(req);
    if (res) return res;
    return staticDir ? serveStatic(staticDir, new URL(req.url).pathname) : new Response("Not Found", { status: 404 });
  },
});

console.log(`Mock qBittorrent on http://localhost:${port}${staticDir ? ` (serving ${staticDir})` : ""}`);
