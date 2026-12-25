import { test as base, expect, type Page } from "@playwright/test";

export interface MockOptions {
  auth?: boolean;
  frozen?: boolean;
  now?: number;
  noPython?: boolean;
  /** An older qBittorrent by its WebAPI version: 2.11.2 is 5.0. */
  webapi?: string;
}

/** "Now" of the mock: torrents were added relative to it (dates are not asserted). */
export const NOW = Math.floor(Date.now() / 1000);

export async function resetMock(page: Page, options: MockOptions = {}) {
  const res = await page.request.post("/__mock/reset", { data: { frozen: true, now: NOW, ...options } });
  expect(res.ok()).toBeTruthy();
}

// biome-ignore lint/suspicious/noConfusingVoidType: an auto fixture that provides no value
export const test = base.extend<{ mock: void }>({
  mock: [
    async ({ page }, use) => {
      await resetMock(page);
      await use();
      // the page polls until it closes: an answer a test is just changing must not fail it afterwards
      await page.unrouteAll({ behavior: "ignoreErrors" });
    },
    { auto: true },
  ],
});

export { expect };

export async function openTorrents(page: Page, hash = "") {
  await page.goto(`./#/torrents${hash}`);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
}

export const row = (page: Page, name: string) => page.getByTestId("torrent-row").filter({ hasText: name });

/** The torrents as the mock qBittorrent has them now (a fresh full maindata). */
export async function serverTorrents(page: Page): Promise<Record<string, Record<string, unknown>>> {
  const res = await page.request.get("./api/v2/sync/maindata?rid=0");
  const data = (await res.json()) as { torrents: Record<string, Record<string, unknown>> };
  return data.torrents;
}

export async function serverTorrent(page: Page, name: string): Promise<Record<string, unknown>> {
  const all = await serverTorrents(page);
  const found = Object.entries(all).find(([, t]) => String(t.name).startsWith(name));
  if (!found) throw new Error(`no torrent ${name}`);
  return { hash: found[0], ...found[1] };
}

/** Replaces the list with `n` loading torrents, "Torrent 0" the slowest; `change` goes out with the next poll. */
export async function manyTorrents(page: Page, n: number) {
  const hash = (i: number | string) => Number(i).toString(16).padStart(40, "0");
  let changes: Record<string, object> = {};
  let rid = 0;
  await page.route("**/sync/maindata*", async (route) => {
    rid++;
    if (route.request().url().endsWith("rid=0")) {
      const data = (await (await route.fetch()).json()) as { torrents: Record<string, object> };
      const [base] = Object.values(data.torrents);
      const entries = Array.from({ length: n }, (_, i) => [
        hash(i),
        { ...base, name: `Torrent ${i}`, state: "downloading", progress: 0.5, dlspeed: (i + 1) * 1000 },
      ]);
      return route.fulfill({ json: { ...data, rid, torrents: Object.fromEntries(entries) } });
    }
    const torrents = changes;
    changes = {};
    return route.fulfill({ json: { rid, torrents } });
  });
  return {
    change(next: Record<number, object>) {
      changes = Object.fromEntries(Object.entries(next).map(([i, delta]) => [hash(i), delta]));
    },
  };
}

/** The answer of torrents/files for a torrent with `n` files in one folder. */
export const manyFiles = (n: number) =>
  Array.from({ length: n }, (_, index) => ({
    index,
    name: `Pack/img_${String(index).padStart(4, "0")}.jpg`,
    size: 1e6,
    progress: 0.5,
    priority: 1,
  }));
