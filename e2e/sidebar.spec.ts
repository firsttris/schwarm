import { expect, openTorrents, serverTorrent, serverTorrents, test } from "./fixtures";

const sidebar = "[data-sidebar=sidebar]";

test("stops, starts and removes all torrents of a category or tag", async ({ page }) => {
  await openTorrents(page);
  const filme = page.locator(sidebar).getByRole("link", { name: "Filme" });
  await filme.click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "Stoppen" }).click();
  await expect
    .poll(
      async () => Object.values(await serverTorrents(page)).filter((t) => String(t.state).startsWith("stopped")).length,
    )
    .toBe(5);
  expect((await serverTorrent(page, "Sintel")).state).toBe("stoppedDL");

  // from another page: the list shows what is about to go
  await page.goto("./#/statistics");
  await filme.click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "3 Torrents entfernen …" }).click();
  await expect(page).toHaveURL(/category=Filme/);
  await page.getByRole("dialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(async () => Object.keys(await serverTorrents(page)).length).toBe(7);
});

test("removes a tracker from all torrents", async ({ page }) => {
  await openTorrents(page);
  await page.locator(sidebar).getByRole("link", { name: "linuxtracker.org" }).click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "Tracker aus allen Torrents entfernen …" }).click();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText("aus 3 Torrents");
  await question.getByRole("button", { name: "Entfernen" }).click();
  await expect(page.locator(sidebar).getByRole("link", { name: "linuxtracker.org" })).toHaveCount(0);
  expect(Object.keys(await serverTorrents(page))).toHaveLength(10);
});

test("a category with its own folder for unfinished files and its own limits", async ({ page }) => {
  await openTorrents(page);
  const linux = page.locator(sidebar).getByRole("link", { name: "Linux", exact: true });
  await linux.click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: "Bearbeiten …" }).click();
  const dialog = page.getByTestId("manage-dialog");
  await expect(dialog.getByLabel("Name")).toHaveValue("Linux");
  await dialog.getByRole("button", { name: "Weitere Optionen" }).click();
  await dialog.getByLabel("Unfertige Downloads").click();
  await page.getByRole("option", { name: "In einem anderen Ordner" }).click();
  await dialog.getByLabel("Ordner für Unfertige").fill("/scratch/linux");
  await dialog.getByLabel("Eigene Grenze").check();
  await dialog.getByRole("textbox", { name: "Bis Ratio" }).fill("3,5");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(dialog.getByTestId("category-list")).toContainText("Linux");

  const data = await (await page.request.get("./api/v2/sync/maindata?rid=0")).json();
  expect(data.categories.Linux).toMatchObject({
    savePath: "/downloads/linux",
    download_path: "/scratch/linux",
    ratio_limit: 3.5,
    seeding_time_limit: -1,
  });
  await dialog.getByRole("button", { name: "Linux bearbeiten" }).click();
  await expect(dialog.getByLabel("Ordner für Unfertige")).toHaveValue("/scratch/linux");
  await expect(dialog.getByRole("textbox", { name: "Bis Ratio" })).toHaveValue("3.5");
});

test("a magnet link the browser hands over opens the add dialog", async ({ page }) => {
  const magnet = "magnet:?xt=urn:btih:9c2e6b8f2b4e0f6c3a1d5e7f9a0b1c2d3e4f5a6b&dn=Cosmos+Laundromat+4K";
  await page.goto(`./#download=${encodeURIComponent(magnet)}`);
  await expect(page.getByTestId("add-dialog").getByLabel("Magnet-Link oder URL")).toHaveValue(magnet);
  await expect(page).toHaveURL(/#\/torrents$/);
});

test("offers to open magnet links with Schwarm", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.registerProtocolHandler = (scheme, url) => Object.assign(window, { registered: [scheme, String(url)] });
  });
  await page.goto("./#/settings?section=ui");
  await page.getByRole("button", { name: "Einrichten" }).click();
  const [scheme, url] = await page.evaluate(() => (window as unknown as { registered: [string, string] }).registered);
  expect(scheme).toBe("magnet");
  expect(url).toMatch(/^http:\/\/localhost:\d+\/#download=%s$/);
});

test("columns of the stock WebUI are there to choose", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Ansicht" }).click();
  for (const name of ["Beliebtheit", "Info-Hash v1", "Privat"]) {
    await page.getByRole("menuitemcheckbox", { name }).click();
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("columnheader", { name: "Beliebtheit" })).toBeVisible();
  await expect(page.getByTestId("torrent-row").filter({ hasText: "Sintel" })).toContainText("Nein");
});

test("an active filter can be switched off after its tag or category is gone", async ({ page }) => {
  await openTorrents(page);
  const sidebar = page.locator("[data-sidebar=sidebar]");
  const rows = page.getByTestId("torrent-row");
  await sidebar.getByRole("link", { name: "behalten", exact: true }).click();
  await expect(rows).toHaveCount(2);
  await page.request.post("./api/v2/torrents/deleteTags", { form: { tags: "4K,Archiv,behalten" } });
  await expect(rows).toHaveCount(0);
  await sidebar.getByRole("link", { name: "behalten", exact: true }).click();
  await expect(rows).toHaveCount(10);
  await expect(sidebar.getByRole("list", { name: "Tags" })).toHaveCount(0);

  await sidebar.getByRole("link", { name: "Spiele", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await page.request.post("./api/v2/torrents/removeCategories", { form: { categories: "Spiele" } });
  await expect(rows).toHaveCount(0);
  await sidebar.getByRole("link", { name: "Spiele", exact: true }).click();
  await expect(rows).toHaveCount(10);
  await expect(sidebar.getByRole("link", { name: "Spiele", exact: true })).toHaveCount(0);
});
