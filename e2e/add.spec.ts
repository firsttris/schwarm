import { expect, openTorrents, serverTorrent, test } from "./fixtures";

const magnet = "magnet:?xt=urn:btih:9c2e6b8f2b4e0f6c3a1d5e7f9a0b1c2d3e4f5a6b&dn=Cosmos+Laundromat+4K";

test("adds a magnet link with a category", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByLabel("Magnet-Link oder URL").fill(magnet);
  await expect(dialog.getByText("Cosmos Laundromat 4K")).toBeVisible();
  await dialog.getByLabel("Kategorie").click();
  await page.getByRole("option", { name: "Filme" }).click();
  await expect(dialog.getByLabel("Speichern in")).toHaveValue("/downloads/filme");
  await dialog.getByText("Weitere Optionen").click();
  await dialog.getByLabel("Tags").fill("4K");
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog).toBeHidden();
  const added = page.getByTestId("torrent-row").filter({ hasText: "Cosmos Laundromat 4K" });
  await expect(added).toContainText("Filme");
  await expect(page.getByTestId("torrent-row")).toHaveCount(11);
  // the folder the dialog showed, although qBittorrent ignores category folders by default
  expect((await serverTorrent(page, "Cosmos")).save_path).toBe("/downloads/filme");
});

test("remembers a category for the next torrent", async ({ page }) => {
  await openTorrents(page);
  const dialog = page.getByTestId("add-dialog");
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await dialog.getByLabel("Magnet-Link oder URL").fill(magnet);
  await dialog.getByLabel("Kategorie").click();
  await page.getByRole("option", { name: "Filme" }).click();
  await dialog.getByLabel("Als Vorgabe merken").check();
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog.getByLabel("Kategorie")).toContainText("Filme");
  await expect(dialog.getByLabel("Als Vorgabe merken")).toHaveCount(0);
});

test("leaves the folder to qBittorrent when it manages torrents automatically", async ({ page }) => {
  await page.request.post("./api/v2/app/setPreferences", {
    form: { json: JSON.stringify({ auto_tmm_enabled: true, add_stopped_enabled: true }) },
  });
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByLabel("Magnet-Link oder URL").fill(magnet);
  await dialog.getByLabel("Kategorie").click();
  await page.getByRole("option", { name: "Filme" }).click();
  // "add stopped" of qBittorrent is the default
  await expect(dialog.getByLabel("Sofort starten")).not.toBeChecked();
  const request = page.waitForRequest(/torrents\/add$/);
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  expect((await request).postData()).not.toContain('name="savepath"');
  await expect(dialog).toBeHidden();
  expect(await serverTorrent(page, "Cosmos")).toMatchObject({
    save_path: "/downloads/filme",
    auto_tmm: true,
    state: "stoppedDL",
  });
});

test("adds a .torrent file", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByRole("tab", { name: "Datei" }).click();
  await dialog.getByTestId("add-file-input").setInputFiles({
    name: "Spring (2019).torrent",
    mimeType: "application/x-bittorrent",
    buffer: Buffer.from("d4:infod4:name6:Springee"),
  });
  await expect(dialog.getByText("Spring (2019).torrent").first()).toBeVisible();
  await dialog.getByLabel("Sofort starten").uncheck();
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  const added = page.getByTestId("torrent-row").filter({ hasText: "Spring (2019)" });
  await expect(added).toContainText("Gestoppt");
});
