import { expect, manyFiles, manyTorrents, serverTorrent, test } from "./fixtures";

test("phone: list, status tabs and full-screen details @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const rows = page.getByTestId("phone-row");
  await expect(rows).toHaveCount(10);
  await page.getByRole("tab", { name: /Seedet 4/ }).click();
  await expect(rows).toHaveCount(4);
  await page.getByRole("tab", { name: "Alle" }).click();
  await rows.filter({ hasText: "ubuntu" }).click();
  const details = page.getByRole("dialog", { name: "ubuntu-26.04-desktop-amd64.iso" });
  await expect(details.getByText("73 %")).toBeVisible();
  await expect(details.getByRole("tab", { name: "Übersicht" })).toBeVisible();
  await details.getByRole("button", { name: "Zurück" }).click();
  await expect(details).toBeHidden();
});

test("phone: bottom navigation and touch targets @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const nav = page.getByRole("navigation", { name: "Hauptmenü" });
  for (const link of await nav.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  await nav.getByRole("link", { name: "Einstellungen" }).click();
  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
});

test("phone: search and sort the list, remembered after another page @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const rows = page.getByTestId("phone-row");
  await page.getByRole("button", { name: "Sortieren und auswählen" }).click();
  await page.getByRole("menuitemradio", { name: "Name" }).click();
  await expect(rows.first()).toContainText("0 A.D.");
  await page.getByRole("button", { name: "Sortieren und auswählen" }).click();
  await page.getByRole("menuitemradio", { name: "Absteigend" }).click();
  await expect(rows.first()).toContainText("ubuntu");
  await page.getByTestId("phone-filter").fill("open movie");
  await expect(rows).toHaveCount(1);

  const nav = page.getByRole("navigation", { name: "Hauptmenü" });
  await nav.getByRole("link", { name: "RSS" }).click();
  await nav.getByRole("link", { name: "Torrents" }).click();
  await expect(page.getByTestId("phone-filter")).toHaveValue("open movie");
  await page.getByRole("button", { name: "Text löschen" }).click();
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText("ubuntu");
});

test("phone: select several torrents and stop them @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const rows = page.getByTestId("phone-row");
  await rows.filter({ hasText: "Sintel" }).dispatchEvent("contextmenu");
  await page.getByRole("menuitem", { name: "Auswählen" }).click();
  await rows.filter({ hasText: "Fedora" }).click();
  const bar = page.getByTestId("selection-bar");
  await expect(bar).toContainText("2 ausgewählt");
  for (const button of await bar.getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
  await bar.getByRole("button", { name: "Stoppen" }).click();
  await expect(rows.filter({ hasText: "Fedora" })).toContainText("Gestoppt");
  expect((await serverTorrent(page, "Sintel")).state).toBe("stoppedDL");
  await bar.getByRole("button", { name: "Alle auswählen" }).click();
  await expect(bar).toContainText("10 ausgewählt");
  await bar.getByRole("button", { name: "Auswahl beenden" }).click();
  await expect(bar).toHaveCount(0);
  await rows.filter({ hasText: "Fedora" }).click();
  await expect(page.getByRole("dialog", { name: /Fedora/ })).toBeVisible();
});

test("phone: slow mode from the speeds @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  await page.getByTestId("phone-speeds").click();
  await page.getByRole("menuitem", { name: /Langsamer Modus/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("phone-speeds")).toContainText("Langsam");
});

test("phone: long press opens the actions @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const item = page.getByTestId("phone-row").filter({ hasText: "debian" });
  await item.dispatchEvent("contextmenu");
  await expect(page.getByRole("menuitem", { name: "Stoppen" })).toBeVisible();
});

test("phone: selecting all takes only what the filter shows @phone", async ({ page }) => {
  await page.goto("./#/torrents");
  const rows = page.getByTestId("phone-row");
  await page.getByRole("button", { name: "Sortieren und auswählen" }).click();
  await page.getByRole("menuitem", { name: /auswählen/ }).click();
  await rows.filter({ hasText: "Big Buck Bunny" }).click();
  await page.getByTestId("phone-filter").fill("ubuntu");
  await expect(rows).toHaveCount(1);
  const bar = page.getByTestId("selection-bar");
  await expect(bar).toContainText("0 ausgewählt");
  await bar.getByRole("button", { name: "Alle auswählen" }).click();
  await expect(bar).toContainText("1 ausgewählt");
});

test("phone: the actions stay open when the torrent moves out of sight @phone", async ({ page }) => {
  const list = await manyTorrents(page, 300);
  await page.goto("./#/torrents");
  const rows = page.getByTestId("phone-row");
  await page.getByRole("button", { name: "Sortieren und auswählen" }).click();
  await page.getByRole("menuitemradio", { name: "Tempo" }).click();
  await expect(rows.first()).toContainText("Torrent 299");
  await rows.first().dispatchEvent("contextmenu");
  await expect(page.getByRole("menu")).toContainText("Torrent 299");
  list.change({ 299: { dlspeed: 0 } });
  await expect(rows.first()).toContainText("Torrent 298");
  await expect(page.getByRole("menu")).toContainText("Torrent 299");
});

test("phone: a long file list scrolls with the details @phone", async ({ page }) => {
  await page.route("**/torrents/files*", (route) => route.fulfill({ json: manyFiles(2000) }));
  await page.goto("./#/torrents");
  await page.getByTestId("phone-row").filter({ hasText: "ubuntu" }).click();
  const details = page.getByRole("dialog", { name: /ubuntu/ });
  await details.getByRole("tab", { name: "Dateien" }).click();
  await expect(details.getByText("img_0000.jpg")).toBeVisible();
  expect(await details.getByRole("listitem").count()).toBeLessThan(60);
  await details.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(details.getByText("img_1999.jpg")).toBeInViewport();
});
