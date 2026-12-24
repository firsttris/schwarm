import { devices, type Page } from "@playwright/test";
import { expect, openTorrents, resetMock, row, test } from "./fixtures";

/**
 * The pictures for the README and the pull requests (docs/screenshots/): desktop and phone,
 * light and dark. Run with `bun run screenshots`.
 */
const dir = "docs/screenshots";
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const { defaultBrowserType: _, ...phone } = devices["Pixel 7"];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`desktop ${scheme}`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`list ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await row(page, "Sintel").getByRole("checkbox").click();
      await row(page, "Fedora").getByRole("checkbox").click();
      await shot(page, `desktop-list-${scheme}`);
    });

    test(`context menu ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await row(page, "Sintel").getByRole("checkbox").click();
      await row(page, "Fedora").getByRole("checkbox").click();
      await row(page, "Fedora").click({ button: "right", delay: 50 });
      await page.getByRole("menuitem", { name: "Erweitert" }).hover();
      await expect(page.getByRole("menuitemcheckbox", { name: "Super-Seeding" })).toBeVisible();
      await shot(page, `desktop-menu-${scheme}`);
    });

    test(`details ${scheme}`, async ({ page }) => {
      // let the transfer run a few seconds so the speed chart has a curve
      await resetMock(page, { frozen: false });
      await openTorrents(page);
      await page.getByRole("button", { name: "ubuntu-26.04-desktop-amd64.iso", exact: true }).click();
      await page.waitForTimeout(9000);
      await shot(page, `desktop-details-${scheme}`);
      await page.getByTestId("details-sheet").getByRole("tab", { name: "Dateien" }).click();
      await page.goto(`./#/torrents?torrent=${await sintelHash(page)}&tab=files`);
      await expect(page.getByText("Sintel.2010.4K.mkv")).toBeVisible();
      await shot(page, `desktop-files-${scheme}`);
      await page.getByTestId("details-sheet").getByRole("tab", { name: "Tracker" }).click();
      await expect(page.getByTestId("tracker-card").first()).toBeVisible();
      await shot(page, `desktop-trackers-${scheme}`);
    });

    test(`quick search ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await page.keyboard.press("/");
      await page.getByTestId("quick-search").getByRole("combobox").fill("in");
      await shot(page, `desktop-quick-${scheme}`);
    });

    test(`add dialog ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await page.getByRole("button", { name: "Hinzufügen" }).click();
      const dialog = page.getByTestId("add-dialog");
      await dialog
        .getByLabel("Magnet-Link oder URL")
        .fill("magnet:?xt=urn:btih:3b245504cf5f11bbdbe1201cea6a6bf45aee1bc0&dn=ubuntu-26.04-desktop-amd64.iso");
      await dialog.getByLabel("Kategorie").click();
      await page.getByRole("option", { name: "Linux" }).click();
      await shot(page, `desktop-add-${scheme}`);
    });
  });

  test.describe(`desktop ${scheme} milestone 2`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`speed menu ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await page.getByTestId("global-speeds").click();
      await page.getByRole("menuitem", { name: /Langsamer Modus/ }).click();
      await expect(page.getByTestId("global-speeds")).toContainText("Langsam");
      await shot(page, `desktop-speed-${scheme}`);
    });

    test(`limits ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await row(page, "debian").click({ button: "right", delay: 50 });
      await page.getByRole("menuitem", { name: "Limits …" }).click();
      await page.getByLabel("Eigene Grenze").check();
      await shot(page, `desktop-limits-${scheme}`);
    });

    test(`categories ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await page.getByRole("button", { name: "Kategorien verwalten" }).click();
      await page.getByTestId("manage-dialog").getByRole("button", { name: "Linux bearbeiten" }).click();
      await shot(page, `desktop-categories-${scheme}`);
    });

    test(`rename files ${scheme}`, async ({ page }) => {
      await page.goto(`./#/torrents?torrent=${await sintelHash(page)}&tab=files`);
      await page.getByRole("button", { name: "Umbenennen …" }).click();
      const dialog = page.getByTestId("rename-files-dialog");
      await dialog.getByLabel("Suchen nach").fill("Sintel\\.(\\w\\w)\\.srt");
      await dialog.getByLabel("Ersetzen durch").fill("Untertitel-$1.srt");
      await dialog.getByLabel("Regulärer Ausdruck").check();
      await shot(page, `desktop-rename-${scheme}`);
    });

    test(`add with files ${scheme}`, async ({ page }) => {
      await openTorrents(page);
      await page.getByRole("button", { name: "Hinzufügen" }).click();
      const dialog = page.getByTestId("add-dialog");
      await dialog
        .getByLabel("Magnet-Link oder URL")
        .fill("magnet:?xt=urn:btih:9c2e6b8f2b4e0f6c3a1d5e7f9a0b1c2d3e4f5a6b&dn=Cosmos+Laundromat");
      await dialog.getByRole("button", { name: "Dateien wählen" }).click();
      await dialog.getByRole("checkbox", { name: "Extras laden" }).uncheck();
      await shot(page, `desktop-add-files-${scheme}`);
    });
  });

  test.describe(`desktop ${scheme} milestone 3`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`search ${scheme}`, async ({ page }) => {
      await page.goto("./#/search");
      await page.getByLabel("Suchbegriff").fill("ubuntu");
      await page.getByRole("button", { name: "Suchen" }).click();
      await expect(page.getByTestId("search-status")).toHaveText("8 Ergebnisse");
      await shot(page, `desktop-search-${scheme}`);
    });

    test(`search plugins ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=search");
      await expect(page.getByTestId("plugin-list")).toContainText("Linuxtracker");
      await shot(page, `desktop-plugins-${scheme}`);
    });
  });

  test.describe(`desktop ${scheme} milestone 4`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`rss feeds ${scheme}`, async ({ page }) => {
      await page.goto("./#/rss");
      await page
        .getByTestId("article-list")
        .getByRole("button", { name: /Ubuntu 26.04.1 LTS Desktop/ })
        .click();
      await shot(page, `desktop-rss-${scheme}`);
    });

    test(`rss rules ${scheme}`, async ({ page }) => {
      await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
      await expect(page.getByTestId("rule-server-count")).toBeVisible();
      await shot(page, `desktop-rules-${scheme}`);
    });
  });

  test.describe(`desktop ${scheme} milestone 5`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`settings downloads ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=downloads");
      await expect(page.getByLabel("Standardordner")).toHaveValue("/downloads");
      await shot(page, `desktop-settings-${scheme}`);
    });

    test(`settings connection ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=connection");
      await expect(page.getByTestId("vpn-note")).toBeVisible();
      await page.getByLabel("Verbindungen insgesamt höchstens").fill("300");
      await expect(page.getByTestId("save-bar")).toBeVisible();
      await shot(page, `desktop-settings-connection-${scheme}`);
    });

    test(`settings all ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=all");
      await page.getByTestId("prefs-search").fill("port");
      await expect(page.locator('[data-pref="listen_port"]')).toBeVisible();
      await shot(page, `desktop-settings-all-${scheme}`);
    });
  });

  test.describe(`desktop ${scheme} milestone 6`, () => {
    test.use({ ...desktop, colorScheme: scheme });

    test(`statistics ${scheme}`, async ({ page }) => {
      await page.goto("./#/statistics");
      await expect(page.getByTestId("statistics")).toContainText("2,81 TB");
      // a few seconds of speed history for the chart
      await page.waitForTimeout(4000);
      await shot(page, `desktop-statistics-${scheme}`);
    });

    test(`log ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=log");
      await expect(page.getByTestId("log-list").locator("li")).toHaveCount(18);
      await shot(page, `desktop-log-${scheme}`);
    });

    test(`creator ${scheme}`, async ({ page }) => {
      await page.goto("./#/settings?section=system");
      await page.getByRole("button", { name: "Erstellen …" }).click();
      const dialog = page.getByTestId("creator-dialog");
      await dialog.getByLabel("Datei oder Ordner auf dem Server").fill("/downloads/urlaub");
      await dialog.getByLabel("Tracker").fill("udp://tracker.example.org:1337/announce");
      await shot(page, `desktop-creator-${scheme}`);
    });
  });

  test.describe(`phone ${scheme}`, () => {
    test.use({ ...phone, colorScheme: scheme });

    test(`phone list ${scheme}`, async ({ page }) => {
      await page.goto("./#/torrents");
      await expect(page.getByTestId("phone-row").first()).toBeVisible();
      await shot(page, `phone-list-${scheme}`);
    });

    test(`phone select ${scheme}`, async ({ page }) => {
      await page.goto("./#/torrents");
      await page.getByRole("button", { name: "Sortieren und auswählen" }).click();
      await page.getByRole("menuitem", { name: "Mehrere auswählen" }).click();
      await page.getByTestId("phone-row").nth(1).click();
      await page.getByTestId("phone-row").nth(2).click();
      await shot(page, `phone-select-${scheme}`);
    });

    test(`phone search ${scheme}`, async ({ page }) => {
      await page.goto("./#/search");
      await page.getByLabel("Suchbegriff").fill("ubuntu");
      await page.getByRole("button", { name: "Suchen" }).click();
      await expect(page.getByTestId("search-status")).toHaveText("8 Ergebnisse");
      await page.locator("input").first().blur();
      await shot(page, `phone-search-${scheme}`);
    });

    test(`phone details ${scheme}`, async ({ page }) => {
      await page.goto("./#/torrents");
      await page.getByTestId("phone-row").filter({ hasText: "ubuntu" }).click();
      await expect(page.getByRole("tab", { name: "Übersicht" })).toBeVisible();
      await shot(page, `phone-details-${scheme}`);
    });
  });
}

async function sintelHash(page: Page): Promise<string> {
  const res = await page.request.get("./api/v2/sync/maindata?rid=0");
  const data = await res.json();
  return Object.entries(data.torrents as Record<string, { name: string }>).find(([, t]) =>
    t.name.startsWith("Sintel"),
  )![0];
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/${name}.png`, animations: "disabled" });
}
