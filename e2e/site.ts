import { cpSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMockApi } from "../dev/mock-api";
import { serveStatic } from "../dev/static";
import { test as base } from "./fixtures";

export interface Site {
  url: string;
  /** A reverse proxy in front answers 502. */
  down: boolean;
  /** Installs a new version: every script has another name, the old ones are gone. */
  update: () => void;
}

/** A qBittorrent of its own with a copy of the build, for tests that update it or take it away. */
function startSite(): { site: Site; stop: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "schwarm-site-"));
  cpSync("dist/public", dir, { recursive: true });
  const mock = createMockApi({ frozen: true });
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      if (site.down) return new Response("Bad Gateway", { status: 502 });
      return (await mock.handle(req)) ?? serveStatic(dir, new URL(req.url).pathname);
    },
  });
  const site: Site = {
    url: `http://localhost:${server.port}/`,
    down: false,
    update() {
      const assets = join(dir, "assets");
      const old = readdirSync(assets).filter((f) => f.endsWith(".js"));
      const renamed = old.map((name) => [name, name.replace(/\.js$/, "2.js")] as const);
      for (const [from, to] of renamed) renameSync(join(assets, from), join(assets, to));
      const texts = renamed.map(([, to]) => join(assets, to));
      for (const file of [join(dir, "index.html"), join(dir, "sw.js"), ...texts]) {
        let text = readFileSync(file, "utf8");
        for (const [from, to] of renamed) text = text.replaceAll(from, to);
        if (file.endsWith("sw.js")) text = text.replace(/VERSION = "[^"]+"/, 'VERSION = "new"');
        writeFileSync(file, text);
      }
    },
  };
  return {
    site,
    stop: () => {
      server.stop(true);
      rmSync(dir, { recursive: true });
    },
  };
}

export const test = base.extend<{ site: Site }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright wants the pattern
  site: async ({}, use) => {
    const { site, stop } = startSite();
    await use(site);
    stop();
  },
});
