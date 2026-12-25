import type { Locator, Page } from "@playwright/test";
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

/** Drags .torrent files onto an element, as from the file manager. */
async function dropFiles(page: Page, target: Locator, names: string[]) {
  const dataTransfer = await page.evaluateHandle((list) => {
    const data = new DataTransfer();
    for (const name of list) data.items.add(new File(["d4:infoe"], name));
    return data;
  }, names);
  for (const type of ["dragenter", "dragover", "drop"]) await target.dispatchEvent(type, { dataTransfer });
}

test("files dropped on or beside the field go to the open dialog", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByRole("tab", { name: "Datei" }).click();
  await dropFiles(page, dialog.getByRole("button", { name: ".torrent-Dateien wählen" }), ["a.torrent"]);
  await expect(dialog.getByRole("button", { name: "a.torrent entfernen" })).toBeVisible();
  await expect(page.getByText("Loslassen zum Hinzufügen")).toHaveCount(0);

  // what is filled in stays
  await dialog.getByText("Weitere Optionen").click();
  await dialog.getByLabel("Tags").fill("4K");
  await dropFiles(page, page.locator("body"), ["b.TORRENT"]);
  await expect(dialog.getByRole("button", { name: "b.TORRENT entfernen" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "a.torrent entfernen" })).toBeVisible();
  await expect(dialog.getByLabel("Tags")).toHaveValue("4K");
});

test("says which links were not added and keeps them", async ({ page }) => {
  await openTorrents(page);
  const there = `magnet:?xt=urn:btih:${(await serverTorrent(page, "ubuntu")).hash}`;
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByLabel("Magnet-Link oder URL").fill(`${magnet}\n${there}`);
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("Torrent hinzugefügt", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Ein Torrent wurde nicht hinzugefügt/)).toBeVisible();
  await expect(dialog.getByLabel("Magnet-Link oder URL")).toHaveValue(there);
  await expect(page.getByTestId("torrent-row").filter({ hasText: "Cosmos" })).toHaveCount(1);
});

test("shows qBittorrent's options and sends them only when changed", async ({ page }) => {
  const options = { torrent_stop_condition: "MetadataReceived", add_to_top_of_queue: true, temp_path: "/ssd/teile" };
  await page.request.post("./api/v2/app/setPreferences", { form: { json: JSON.stringify(options) } });
  await openTorrents(page);
  const dialog = page.getByTestId("add-dialog");
  const send = async () => {
    const request = page.waitForRequest(/torrents\/add$/);
    await dialog.getByRole("button", { name: "Hinzufügen" }).click();
    await expect(dialog).toBeHidden();
    const body = (await request).postData() ?? "";
    return (name: string) => new RegExp(`name="${name}"\\s+(\\S+)`).exec(body)?.[1];
  };
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await dialog.getByLabel("Magnet-Link oder URL").fill(magnet);
  await dialog.getByText("Weitere Optionen").click();
  await expect(dialog.getByLabel("Anhalten, wenn")).toHaveText("die Infos da sind");
  await expect(dialog.getByLabel("Oben in die Warteschlange")).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Unfertige Dateien woanders ablegen" })).toBeChecked();
  await expect(dialog.getByRole("combobox", { name: "Unfertige Dateien woanders ablegen" })).toHaveAttribute(
    "placeholder",
    "/ssd/teile",
  );
  let sent = await send();
  for (const name of ["stopCondition", "addToTopOfQueue", "useDownloadPath"]) expect(sent(name)).toBeUndefined();

  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await dialog.getByLabel("Magnet-Link oder URL").fill("magnet:?xt=urn:btih:1111111111111111111111111111111111111111");
  await dialog.getByText("Weitere Optionen").click();
  await dialog.getByLabel("Anhalten, wenn").click();
  await page.getByRole("option", { name: "Nie" }).click();
  await dialog.getByLabel("Oben in die Warteschlange").uncheck();
  await dialog.getByRole("checkbox", { name: "Unfertige Dateien woanders ablegen" }).uncheck();
  sent = await send();
  expect(sent("stopCondition")).toBe("None");
  expect(sent("addToTopOfQueue")).toBe("false");
  expect(sent("useDownloadPath")).toBe("false");
});

test("refuses a limit that is no number", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByLabel("Magnet-Link oder URL").fill(magnet);
  await dialog.getByText("Weitere Optionen").click();
  await dialog.getByLabel("↓ Limit").fill("5 MB/s");
  await expect(dialog.getByRole("button", { name: "Hinzufügen" })).toBeDisabled();
  await dialog.getByLabel("↓ Limit").fill("0,5");
  const request = page.waitForRequest(/torrents\/add$/);
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  expect((await request).postData()).toContain("500000");
});

test("takes files with the same name, and one again after it was taken out", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const dialog = page.getByTestId("add-dialog");
  await dialog.getByRole("tab", { name: "Datei" }).click();
  const input = dialog.getByTestId("add-file-input");
  for (const content of ["d4:infoe", "d4:info-other-e"]) {
    await input.setInputFiles({
      name: "a.torrent",
      mimeType: "application/x-bittorrent",
      buffer: Buffer.from(content),
    });
    // a browser reports the same file only when the field was emptied
    expect(await input.evaluate((e: HTMLInputElement) => e.value)).toBe("");
  }
  const entries = dialog.getByRole("button", { name: "a.torrent entfernen" });
  await expect(entries).toHaveCount(2);
  await entries.first().click();
  await expect(entries).toHaveCount(1);
});
