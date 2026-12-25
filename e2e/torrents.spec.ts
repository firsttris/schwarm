import { expect, manyTorrents, openTorrents, row, serverTorrent, test } from "./fixtures";

test("shows the torrents of the mock with summary, counts and footer", async ({ page }) => {
  await openTorrents(page);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
  await expect(page.getByTestId("summary")).toHaveText("3 laden, 4 seeden, 2 gestoppt, 1 mit Fehler.");
  await expect(page.getByTestId("row-count")).toHaveText("0 von 10 Zeilen ausgewählt.");
  const sidebar = page.locator("[data-sidebar=sidebar]");
  await expect(sidebar.getByRole("link", { name: "Lädt" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Filme" })).toBeVisible();
  await expect(page.getByTestId("connection-card")).toContainText("193.29.106.24");
  await expect(page.getByTestId("global-speeds")).toContainText("38,4 MB/s");
  await expect(row(page, "ubuntu-26.04")).toContainText("73 %");
  await expect(row(page, "0 A.D.")).toContainText("Fehler");
});

test("filters by status, category and text", async ({ page }) => {
  await openTorrents(page);
  const sidebar = page.locator("[data-sidebar=sidebar]");
  await sidebar.getByRole("link", { name: "Lädt" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(3);
  await expect(page).toHaveURL(/status=downloading/);
  await sidebar.getByRole("link", { name: "Alle" }).click();
  await sidebar.getByRole("link", { name: "Filme" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(3);
  await sidebar.getByRole("link", { name: "Filme" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);

  await page.getByTestId("torrent-filter").fill("cinnamon iso");
  await expect(page.getByTestId("torrent-row")).toHaveCount(1);
  await expect(row(page, "linuxmint")).toBeVisible();
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);

  // faceted filter
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: /Gestoppt/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("torrent-row")).toHaveCount(2);
});

test("filters with a regular expression on the save path", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Filteroptionen" }).click();
  await page.getByRole("menuitemradio", { name: "Speicherort" }).click();
  await page.getByRole("button", { name: "Filteroptionen" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Regulärer Ausdruck" }).click();
  await page.keyboard.press("Escape");
  await page.getByTestId("torrent-filter").fill("/(filme|spiele)$");
  await expect(page.getByTestId("torrent-row")).toHaveCount(4);
});

test("sorts by name and keeps columns from the view menu", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Nach Name sortieren" }).click();
  await expect(page.getByTestId("torrent-row").first()).toContainText("0 A.D.");
  await page.getByRole("button", { name: "Ansicht" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Größe", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("columnheader", { name: "Größe" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("columnheader", { name: "Größe" })).toBeVisible();
});

test("keeps the sorting over a reload, and the filters while visiting another page", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Nach Name sortieren" }).click();
  await page.getByTestId("torrent-filter").fill("linux");
  const count = await page.getByTestId("torrent-row").count();
  expect(count).toBeLessThan(10);
  const sidebar = page.locator("[data-sidebar=sidebar]");
  await sidebar.getByRole("link", { name: "RSS" }).click();
  await sidebar.getByRole("link", { name: "Alle" }).click();
  await expect(page.getByTestId("torrent-filter")).toHaveValue("linux");
  await expect(page.getByTestId("torrent-row")).toHaveCount(count);
  await page.reload();
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
  await expect(page.getByTestId("torrent-row").first()).toContainText("0 A.D.");
});

test("selects rows and stops them from the toolbar", async ({ page }) => {
  await openTorrents(page);
  await row(page, "Sintel").getByRole("checkbox").click();
  await row(page, "Fedora").getByRole("checkbox").click();
  await expect(page.getByTestId("selection-count")).toHaveText("2 ausgewählt");
  await expect(page.getByTestId("row-count")).toHaveText("2 von 10 Zeilen ausgewählt.");
  await page.getByRole("button", { name: "Stoppen" }).click();
  await expect(row(page, "Sintel")).toContainText("Gestoppt");
  await expect(row(page, "Fedora")).toContainText("Gestoppt");
  await expect(page.getByTestId("summary")).toHaveText("1 lädt, 4 seeden, 4 gestoppt, 1 mit Fehler.");
});

test("keyboard: select all, space toggles, delete asks", async ({ page }) => {
  await openTorrents(page);
  await row(page, "linuxmint").click();
  await page.keyboard.press(" ");
  await expect(row(page, "linuxmint")).toContainText(/Stockt|Lädt/);
  await page.getByTestId("torrent-table").focus();
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("row-count")).toHaveText("10 von 10 Zeilen ausgewählt.");
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog", { name: "10 Torrents entfernen?" })).toBeVisible();
  await page.getByRole("button", { name: "Abbrechen" }).click();
});

test("context menu sets the category and removes a torrent", async ({ page }) => {
  await openTorrents(page);
  await row(page, "Tears of Steel").click({ button: "right", delay: 50 });
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: /^Starten/ })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: ".torrent exportieren" })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Kategorie" }).hover();
  await page.getByRole("menuitemradio", { name: "Daten" }).click();
  await expect(row(page, "Tears of Steel")).toContainText("Daten");

  await row(page, "Tears of Steel").click({ button: "right", delay: 50 });
  await page.getByRole("menuitem", { name: /Entfernen/ }).click();
  const dialog = page.getByRole("dialog", { name: "Torrent entfernen?" });
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Entfernen" }).click();
  await expect(row(page, "Tears of Steel")).toHaveCount(0);
  await expect(page.getByTestId("torrent-row")).toHaveCount(9);
});

test("row menu toggles an advanced option and tags", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Aktionen für debian-13.2.0-amd64-DVD-1.iso" }).click();
  await page.getByRole("menuitem", { name: "Tags" }).hover();
  await page.getByRole("menuitemcheckbox", { name: "behalten" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "behalten" }).click();
  await expect(row(page, "debian")).toBeVisible();
  await expect(page.getByTestId("torrent-row")).toHaveCount(3);
});

test("one odd value in a torrent does not take the list down", async ({ page }) => {
  await page.route("**/api/v2/sync/maindata*", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    // infinite is null in JSON (popularity); and something no version sends today
    for (const t of Object.values<Record<string, unknown>>(json.torrents ?? {})) {
      t.popularity = null;
      t.last_activity = "unbekannt";
    }
    await route.fulfill({ response, json });
  });
  await openTorrents(page);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});

test("leaves out names with an excluded word", async ({ page }) => {
  await openTorrents(page);
  await page.getByTestId("torrent-filter").fill("iso");
  const all = await page.getByTestId("torrent-row").count();
  await page.getByTestId("torrent-filter").fill("iso -cinnamon");
  await expect(page.getByTestId("torrent-row")).toHaveCount(all - 1);
  await expect(row(page, "linuxmint")).toHaveCount(0);
});

test("a filter takes hidden torrents out of the selection", async ({ page }) => {
  await openTorrents(page);
  await row(page, "Big Buck Bunny").getByRole("checkbox").click();
  await page.getByTestId("torrent-filter").fill("ubuntu");
  await expect(page.getByTestId("torrent-row")).toHaveCount(1);
  await expect(page.getByTestId("row-count")).toHaveText("0 von 1 Zeilen ausgewählt.");
  await expect(page.getByTestId("selection-count")).toHaveCount(0);
  await page.getByTestId("torrent-table").focus();
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection-count")).toHaveText("1 ausgewählt");
  await page.keyboard.press("Delete");
  await page.getByRole("dialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(0);
  await page.getByTestId("torrent-filter").fill("");
  await expect(page.getByTestId("torrent-row")).toHaveCount(9);
  await expect(row(page, "Big Buck Bunny")).toHaveAttribute("aria-selected", "false");
});

test("keys in the menu of a row leave the selected torrent alone", async ({ page }) => {
  await openTorrents(page);
  await row(page, "ubuntu-26.04").click();
  const actions: string[] = [];
  page.on("request", (r) => {
    if (/torrents\/(stop|start|recheck)$/.test(r.url())) actions.push(`${r.url().split("/").pop()} ${r.postData()}`);
  });
  const button = row(page, "Big Buck Bunny").getByRole("button", { name: /^Aktionen für/ });
  await button.click();
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // the menu moves the focus a moment after the key
  const recheck = page.getByRole("menuitem", { name: /prüfen/ });
  await recheck.focus();
  await page.keyboard.press("ArrowDown");
  await expect(recheck).not.toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(recheck).toBeFocused();
  await expect(row(page, "ubuntu-26.04")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Space");
  await expect(page.getByRole("menu")).toHaveCount(0);
  const hash = (await serverTorrent(page, "Big Buck Bunny")).hash;
  await expect.poll(() => actions).toEqual([`recheck hashes=${hash}`]);
});

test("Enter presses the focused button, a clicked name keeps the focus", async ({ page }) => {
  await openTorrents(page);
  await row(page, "ubuntu-26.04").click();
  await page.getByRole("button", { name: "Nach Name sortieren" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  const name = row(page, "Big Buck Bunny").getByRole("button", { name: /^Big Buck/ });
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("details-sheet").getByRole("heading", { name: "Big Buck Bunny" })).toBeVisible();
  await expect(name).toBeFocused();
});

test("Shift and a click select the row when the first one is filtered out", async ({ page }) => {
  await openTorrents(page);
  await row(page, "Big Buck Bunny").click();
  await page.getByTestId("torrent-filter").fill("iso");
  await row(page, "ubuntu-26.04").click({ modifiers: ["Shift"], position: { x: 600, y: 20 } });
  await expect(row(page, "ubuntu-26.04")).toHaveAttribute("aria-selected", "true");
});

test("the question for removing is gone after leaving the page", async ({ page }) => {
  await page.goto("./#/rss");
  await openTorrents(page);
  await row(page, "Big Buck Bunny").click();
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("torrent-table")).toHaveCount(0);
  await page.goForward();
  await expect(row(page, "Big Buck Bunny")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("exports more torrents than Chrome downloads at once", async ({ page }) => {
  await manyTorrents(page, 15);
  await page.route("**/torrents/export*", (r) =>
    r.fulfill({ body: "d4:infoe", headers: { "content-type": "application/x-bittorrent" } }),
  );
  let downloads = 0;
  page.on("download", () => downloads++);
  await openTorrents(page);
  await page.getByTestId("torrent-table").focus();
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: /\.torrent/ }).click();
  await expect.poll(() => downloads, { timeout: 15_000 }).toBe(15);
});

test("the menu of a row stays open when the row moves out of sight", async ({ page }) => {
  const list = await manyTorrents(page, 300);
  await openTorrents(page);
  await page.getByRole("button", { name: "Nach Tempo sortieren" }).click();
  await expect(page.getByTestId("torrent-row").first()).toContainText("Torrent 299");
  await row(page, "Torrent 299")
    .getByRole("button", { name: /^Aktionen für/ })
    .click();
  await expect(page.getByRole("menu")).toContainText("Torrent 299");
  list.change({ 299: { dlspeed: 0 } });
  await expect(page.getByTestId("torrent-row").first()).toContainText("Torrent 298");
  await expect(page.getByRole("menu")).toContainText("Torrent 299");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
});
