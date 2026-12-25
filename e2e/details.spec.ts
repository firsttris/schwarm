import { expect, openTorrents, row, test } from "./fixtures";

test("details panel shows the four tabs", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const sheet = page.getByTestId("details-sheet");
  await expect(sheet.getByRole("heading", { name: "Sintel (2010) 4K Open Movie" })).toBeVisible();
  await expect(page).toHaveURL(/torrent=/);

  // Übersicht
  await expect(sheet.getByText("Hochgeladen")).toBeVisible();
  await expect(sheet.getByText("14 von 139")).toBeVisible();
  await expect(sheet.getByText("Info-Hash v1")).toBeVisible();

  // Dateien: tree with priorities
  await sheet.getByRole("tab", { name: "Dateien" }).click();
  await expect(sheet.getByText("Sintel.2010.4K.mkv")).toBeVisible();
  await expect(sheet.getByText("4 von 6 Dateien")).toBeVisible();
  await sheet.getByRole("button", { name: "Priorität von Making-of.mkv" }).click();
  await page.getByRole("menuitemradio", { name: "Hoch" }).click();
  await expect(sheet.getByText("5 von 6 Dateien")).toBeVisible();

  // Peers
  await sheet.getByRole("tab", { name: "Peers" }).click();
  await expect(sheet.getByText("Transmission 4.0.6")).toBeVisible();
  await sheet.getByRole("option").filter({ hasText: "Deluge" }).click();
  await expect(sheet.getByText("192.0.2.88:50321")).toBeVisible();
  await sheet.getByRole("button", { name: "Sperren" }).click();
  await expect(sheet.getByText("Deluge 2.1.1")).toHaveCount(0);

  // Tracker incl. web seeds
  await sheet.getByRole("tab", { name: "Tracker" }).click();
  await expect(sheet.getByTestId("tracker-card")).toHaveCount(3);
  await expect(sheet.getByText("Zeitüberschreitung: Tracker antwortet nicht.")).toBeVisible();
  await expect(sheet.getByText("https://download.blender.org/durian/movies/")).toBeVisible();
  await sheet.getByRole("button", { name: "Tracker hinzufügen" }).click();
  await page.getByRole("textbox", { name: "Tracker" }).fill("udp://tracker.new.example:1337/announce");
  await page.getByRole("dialog", { name: "Tracker hinzufügen" }).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(sheet.getByTestId("tracker-card")).toHaveCount(4);

  await sheet.getByRole("button", { name: "Schließen" }).click();
  await expect(page).not.toHaveURL(/torrent=/);
});

test("the list stays usable next to the open details", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const panel = page.getByTestId("details-sheet");
  await expect(panel.getByRole("heading", { name: "Sintel" })).toBeVisible();
  // the list makes room instead of scrolling sideways
  const table = page.getByTestId("torrent-table");
  await expect.poll(() => table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);

  await panel.getByRole("tab", { name: "Dateien" }).click();
  await row(page, "Fedora").click({ position: { x: 60, y: 10 } });
  await expect(panel.getByRole("heading", { name: "Fedora" })).toBeVisible();
  await expect(panel.getByRole("tab", { name: "Dateien" })).toHaveAttribute("aria-selected", "true");
  // opening was one step in the browser's history, changing the torrent was none
  await page.goBack();
  await expect(page).toHaveURL(/#\/torrents$/);
  await expect(panel).toHaveCount(0);

  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("shows how many peers have the pieces while a torrent loads", async ({ page }) => {
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const panel = page.getByTestId("details-sheet");
  const bar = panel.getByRole("img", { name: /^So viele Peers haben jedes Stückchen: \d+–\d+$/ });
  await expect(bar).toBeVisible();
  // something is drawn: the columns differ
  await expect
    .poll(() =>
      bar.evaluate((el) => {
        const c = el as HTMLCanvasElement;
        const data = c.getContext("2d")!.getImageData(0, Math.floor(c.height / 2), c.width, 1).data;
        return new Set(new Uint32Array(data.buffer)).size;
      }),
    )
    .toBeGreaterThan(5);

  // a finished torrent does not need it
  await page.getByRole("button", { name: "Big Buck Bunny 60fps 4K", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Big Buck Bunny 60fps 4K" })).toBeVisible();
  await expect(panel.getByRole("img", { name: /Stückchen geladen/ })).toBeVisible();
  await expect(panel.getByText("Bei anderen vorhanden")).toHaveCount(0);
});

test("peers without countries, over IPv6 and over I2P", async ({ page }) => {
  await page.request.post("./api/v2/app/setPreferences", {
    form: { json: JSON.stringify({ resolve_peer_countries: false }) },
  });
  await page.route("**/api/v2/sync/torrentPeers*", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (json.full_update) {
      const [, first] = Object.entries<Record<string, unknown>>(json.peers)[0]!;
      const { ip: _ip, port: _port, ...rest } = first;
      json.peers["abc.b32.i2p"] = { ...rest, client: "I2PSnark", i2p_dest: "abc.b32.i2p" };
      json.peers["[2001:db8::7]:6881"] = { ...first, client: "Tixati", ip: "2001:db8::7", port: 6881 };
    }
    await route.fulfill({ response, json });
  });
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const sheet = page.getByTestId("details-sheet");
  await sheet.getByRole("tab", { name: "Peers" }).click();
  await expect(sheet.getByText("Transmission 4.0.6")).toBeVisible();

  // qBittorrent can ban only IP addresses
  await sheet.getByRole("option").filter({ hasText: "I2PSnark" }).click();
  await expect(sheet.getByText("abc.b32.i2p")).toHaveCount(2);
  await expect(sheet.getByRole("button", { name: "Sperren" })).toHaveCount(0);

  await sheet.getByRole("option").filter({ hasText: "Tixati" }).click();
  const banned = page.waitForRequest(/transfer\/banPeers$/);
  await sheet.getByRole("button", { name: "Sperren" }).click();
  expect(new URLSearchParams((await banned).postData()!).get("peers")).toBe("[2001:db8::7]:6881");
  const log = await (await page.request.get("./api/v2/log/peers")).json();
  expect(log.at(-1).ip).toBe("2001:db8::7");
});

test("says when the peers can not be read", async ({ page }) => {
  await page.route("**/api/v2/sync/torrentPeers*", (route) => route.fulfill({ status: 500, body: "" }));
  await openTorrents(page);
  await page.getByRole("button", { name: "Sintel (2010) 4K Open Movie", exact: true }).click();
  const sheet = page.getByTestId("details-sheet");
  await sheet.getByRole("tab", { name: "Peers" }).click();
  await expect(sheet.getByText("Die Peers konnten nicht geladen werden.")).toBeVisible({ timeout: 10_000 });
});
