import { expect, openTorrents, resetMock, test } from "./fixtures";

test("asks for a login only when qBittorrent answers 403", async ({ page }) => {
  await resetMock(page, { auth: true });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
  await page.getByLabel("Benutzername").fill("admin");
  await page.getByLabel("Passwort").fill("falsch");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("alert")).toHaveText("Benutzername oder Passwort stimmen nicht.");
  await page.getByLabel("Passwort").fill("adminadmin");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});

test("switches between light, dark and system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openTorrents(page);
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);
  await page.getByTestId("app-menu").click();
  await page.getByRole("menuitemradio", { name: "Dunkel" }).click();
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByTestId("app-menu").click();
  await page.getByRole("menuitemradio", { name: "Wie das System" }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveClass(/dark/);
});

test("says when qBittorrent stops answering, and recovers", async ({ page }) => {
  await openTorrents(page);
  await expect(page.getByTestId("offline-banner")).toHaveCount(0);
  await page.route("**/api/v2/**", (route) => route.abort());
  await expect(page.getByTestId("offline-banner")).toContainText("Die Angaben sind von", { timeout: 10_000 });
  await expect(page.getByTestId("connection-card")).toContainText("qBittorrent antwortet nicht");
  await page.unroute("**/api/v2/**");
  await expect(page.getByTestId("offline-banner")).toHaveCount(0, { timeout: 10_000 });
});

test("says so too when the device itself has no network", async ({ page, context }) => {
  await openTorrents(page);
  await context.setOffline(true);
  await expect(page.getByTestId("offline-banner")).toContainText("Die Angaben sind von", { timeout: 10_000 });
  await context.setOffline(false);
  await expect(page.getByTestId("offline-banner")).toHaveCount(0, { timeout: 10_000 });
});

for (const [name, answer] of [
  ["401, as for a wrong Host header", { status: 401, body: "Unauthorized" }],
  ["500", { status: 500, body: "Internal Server Error" }],
  ["the login page of a proxy", { status: 200, body: "<html>login</html>", contentType: "text/html" }],
] as const) {
  test(`says when something else answers: ${name}`, async ({ page }) => {
    await openTorrents(page);
    await page.route("**/api/v2/**", (route) => route.fulfill(answer));
    const banner = page.getByTestId("offline-banner");
    await expect(banner).toContainText("Unerwartete Antwort statt der Torrents", { timeout: 10_000 });
    await expect(banner).toContainText("Die Angaben sind von");
    await expect(banner.getByRole("button", { name: "Neu laden" })).toBeVisible();
    await page.unroute("**/api/v2/**");
    await expect(banner).toHaveCount(0, { timeout: 10_000 });
  });
}

test("asks at once when the tab is looked at again", async ({ page }) => {
  await openTorrents(page);
  const show = (state: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, state);
  await show("hidden");
  // the next answer starts the slow interval of a hidden tab
  await page.waitForResponse("**/sync/maindata**");
  await page.waitForTimeout(300);
  await Promise.all([page.waitForRequest("**/sync/maindata**", { timeout: 1000 }), show("visible")]);
});

test("waits for qBittorrent instead of showing an empty list", async ({ page }) => {
  // no answer yet
  await page.route("**/api/v2/**", () => undefined);
  await page.goto("./");
  await expect(page.getByTestId("torrent-table")).toContainText("Torrents werden geladen");
  // not there at all
  await page.unroute("**/api/v2/**");
  await page.route("**/api/v2/**", (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId("offline-banner")).toContainText("Läuft das Programm", { timeout: 10_000 });
  await expect(page.getByTestId("summary")).toHaveText("qBittorrent antwortet nicht");
  await page.unroute("**/api/v2/**");
  await expect(page.getByTestId("torrent-row")).toHaveCount(10, { timeout: 15_000 });
});

test("settings keep density and columns in the browser", async ({ page }) => {
  await openTorrents(page);
  await page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "Einstellungen" }).click();
  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
  await page.getByRole("link", { name: "Oberfläche" }).click();
  await expect(page.getByRole("heading", { name: "Oberfläche" })).toBeVisible();
  await page.getByLabel("Kompakt").check();
  await page.getByLabel("Ratio", { exact: true }).uncheck();
  await page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "Alle" }).click();
  await expect(page.getByRole("columnheader", { name: "Ratio", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("torrent-row").first()).toHaveCSS("height", "40px");
});

test("serves the build like qBittorrent: hash routes, no SPA fallback", async ({ page, request }) => {
  // sendWebUIFile in webapplication.cpp: anything but a file of the folder is an error
  expect((await request.get("./torrents")).status()).toBe(500);
  await page.goto("./#/torrents?status=seeding");
  await expect(page.getByTestId("torrent-row")).toHaveCount(4);
});
