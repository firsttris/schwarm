import { expect, openTorrents, resetMock, row, serverTorrent, test } from "./fixtures";

test("qBittorrent 5.0: what it cannot do is not offered, the rest works", async ({ page }) => {
  await resetMock(page, { webapi: "2.11.2" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const missing: string[] = [];
  page.on("response", (r) => r.status() === 404 && missing.push(r.url()));

  await openTorrents(page);
  await page.getByTestId("app-menu").click();
  await expect(page.getByRole("menuitem", { name: "Alle stoppen" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Alles anhalten" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // pieces come from the properties there
  await page.getByRole("button", { name: "Big Buck Bunny 60fps 4K", exact: true }).click();
  const panel = page.getByTestId("details-sheet");
  await expect(panel.getByText(/^[1-9][\d.]* × /)).toBeVisible();
  await panel.getByRole("button", { name: "Alle Angaben" }).click();
  await expect(panel.getByRole("button", { name: "Kommentar bearbeiten" })).toHaveCount(0);
  await expect(panel).not.toContainText("NaN");
  await expect(panel).not.toContainText("Invalid");
  await panel.getByRole("tab", { name: "Dateien" }).click();
  await expect(
    panel
      .getByRole("treeitem")
      .or(panel.getByText(/\.(mkv|mp4)/))
      .first(),
  ).toBeVisible();
  await expect(panel.getByRole("link", { name: /herunterladen/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // adding works without the metadata
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog
    .getByLabel("Magnet-Link oder URL")
    .fill("magnet:?xt=urn:btih:9c2e6b8f2b4e0f6c3a1d5e7f9a0b1c2d3e4f5a6b&dn=Cosmos+Laundromat+4K");
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(row(page, "Cosmos")).toBeVisible();

  // a tracker of several torrents goes one torrent at a time
  const tracker = page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "linuxtracker.org" });
  await tracker.click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "Tracker aus allen Torrents entfernen …" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(tracker).toHaveCount(0);

  await page.goto("./#/settings?section=all");
  await expect(page.locator("[data-pref=torrent_files_backup_dir]")).toBeVisible();
  await expect(page.locator("[data-pref=torrent_files_backup_enabled]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cookies" })).toHaveCount(0);
  await page.goto("./#/settings?section=system");
  await expect(page.getByTestId("about")).toContainText("2.11.2");
  await expect(page.getByTestId("api-key")).toHaveCount(0);

  expect(errors).toEqual([]);
  expect(missing).toEqual([]);
});

test("Schwarm's settings follow to another browser", async ({ page, browser }) => {
  await page.goto("./#/settings?section=ui");
  await expect(page.getByText("gelten auf allen Geräten")).toBeVisible();
  const stored = page.waitForResponse(/clientdata\/store$/);
  await page.getByLabel("Beliebtheit").check();
  expect((await stored).ok()).toBe(true);

  const other = await browser.newContext({ locale: "de-DE", viewport: { width: 1440, height: 900 } });
  const second = await other.newPage();
  await second.goto(new URL("./#/torrents", page.url().replace(/#.*/, "")).href);
  await expect(second.getByRole("columnheader", { name: "Beliebtheit" })).toBeVisible();
  await other.close();
});

test("a feed gets its own refresh interval", async ({ page }) => {
  await page.goto("./#/rss");
  const open = async () => {
    const feed = page.getByTestId("feed-list").getByRole("button", { name: /^Ubuntu Releases/ });
    await feed.hover();
    await page.getByRole("button", { name: "Aktionen für Ubuntu Releases" }).click();
    await page.getByRole("menuitem", { name: "Wie oft aktualisieren …" }).click();
  };
  await open();
  await page.getByLabel("Minuten").fill("15");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect
    .poll(async () => JSON.stringify(await (await page.request.get("./api/v2/rss/items")).json()))
    .toContain('"refreshInterval":900');
  await open();
  await expect(page.getByLabel("Minuten")).toHaveValue("15");
  await page.getByLabel("Minuten").fill("");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect
    .poll(async () => JSON.stringify(await (await page.request.get("./api/v2/rss/items")).json()))
    .not.toContain("refreshInterval");
});

test("edits the comment of a torrent", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const panel = page.getByTestId("details-sheet");
  await panel.getByRole("button", { name: "Alle Angaben" }).click();
  await panel.getByRole("button", { name: "Kommentar bearbeiten" }).click();
  await page.getByRole("textbox", { name: "Kommentar" }).fill("Für den Filmabend");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(panel).toContainText("Für den Filmabend");
  expect((await serverTorrent(page, "Sintel")).comment).toBe("Für den Filmabend");
});

test("qBittorrent 5.1: a new folder for a category keeps its folder for unfinished files", async ({ page }) => {
  await resetMock(page, { webapi: "2.11.4" });
  await page.request.post("./api/v2/torrents/editCategory", {
    form: { category: "Linux", savePath: "/downloads/linux", downloadPathEnabled: "true", downloadPath: "/scratch" },
  });
  await page.goto("./#/settings");
  await page.getByLabel("Linux", { exact: true }).fill("/data/linux");
  await page.getByLabel("Linux", { exact: true }).blur();
  await expect(page.getByText("Kategorie gespeichert")).toBeVisible();
  const data = await (await page.request.get("./api/v2/sync/maindata?rid=0")).json();
  expect(data.categories.Linux).toMatchObject({ savePath: "/data/linux", download_path: "/scratch" });
});

test("qBittorrent 5.1: without subcategories the folder has the whole name of the category", async ({ page }) => {
  await resetMock(page, { webapi: "2.11.4" });
  await page.request.post("./api/v2/torrents/createCategory", { form: { category: "Filme/4K", savePath: "" } });
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByLabel("Kategorie").click();
  await page.getByRole("option", { name: "Filme/4K" }).click();
  // categorySavePath in sessionimpl.cpp at release-5.1.0
  await expect(dialog.getByLabel("Speichern in")).toHaveValue("/downloads/Filme/4K");
});

test("qBittorrent 5.1: says when a torrent could not be added", async ({ page }) => {
  await resetMock(page, { webapi: "2.11.4" });
  // 200 with "Fails.", for example for a torrent that is already there (addAction at release-5.1.0)
  await page.route("**/api/v2/torrents/add", (route) => route.fulfill({ status: 200, body: "Fails." }));
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog
    .getByLabel("Magnet-Link oder URL")
    .fill("magnet:?xt=urn:btih:9c2e6b8f2b4e0f6c3a1d5e7f9a0b1c2d3e4f5a6b&dn=Cosmos+Laundromat+4K");
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("Das hat nicht geklappt")).toBeVisible();
  await expect(dialog).toBeVisible();
});

test("qBittorrent 5.0: removes a tracker with an escaped sign in its address", async ({ page }) => {
  await resetMock(page, { webapi: "2.11.2" });
  const hash = String((await serverTorrent(page, "debian")).hash);
  const url = "https://escaped.example.org/announce?key=a%2Fb";
  await page.request.post("./api/v2/torrents/addTrackers", { form: { hash, urls: url } });
  await openTorrents(page);
  const tracker = page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "escaped.example.org" });
  await tracker.click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "Tracker aus allen Torrents entfernen …" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByText(/escaped\.example\.org. entfernt/)).toBeVisible();
  const left = await (await page.request.get(`./api/v2/torrents/trackers?hash=${hash}`)).json();
  expect(left.map((t: { url: string }) => t.url)).not.toContain(url);
});

test("two open browsers do not undo each other's settings", async ({ page, browser }) => {
  await openTorrents(page);
  const other = await browser.newContext({ locale: "de-DE", viewport: { width: 1440, height: 900 } });
  const second = await other.newPage();
  await second.goto(new URL("./#/settings?section=ui", page.url().replace(/#.*/, "")).href);
  const stored = second.waitForResponse(/clientdata\/store$/);
  await second.getByLabel("Beliebtheit").check();
  await stored;
  await other.close();

  // the first one still has the old columns and changes something else
  await page.goto("./#/settings?section=ui");
  const again = page.waitForResponse(/clientdata\/store$/);
  await page.getByLabel("Kompakt").check();
  await again;
  const data = JSON.stringify(await (await page.request.get("./api/v2/clientdata/load")).json());
  expect(data).toContain("compact");
  expect(data).toContain("popularity");
});

test("a setting that did not reach qBittorrent is sent on the next visit", async ({ page }) => {
  await page.goto("./#/settings?section=ui");
  const first = page.waitForResponse(/clientdata\/store$/);
  await page.getByLabel("Beliebtheit").check();
  await first;
  await page.route("**/api/v2/clientdata/store", (route) => route.abort());
  const lost = page.waitForEvent("requestfailed", (r) => r.url().endsWith("clientdata/store"));
  await page.getByLabel("Kompakt").check();
  await lost;
  await page.unroute("**/api/v2/clientdata/store");

  const stored = page.waitForResponse(/clientdata\/store$/);
  await page.reload();
  await stored;
  await expect(page.getByLabel("Kompakt")).toBeChecked();
  const data = JSON.stringify(await (await page.request.get("./api/v2/clientdata/load")).json());
  expect(data).toContain("compact");
});
