import { expect, openTorrents, resetMock, serverTorrent, test } from "./fixtures";

test("quick search finds torrents, pages and actions", async ({ page }) => {
  await openTorrents(page);
  const quick = page.getByTestId("quick-search");
  await page.keyboard.press("/");
  await quick.getByRole("combobox").fill("sint");
  await page.keyboard.press("Enter");
  await expect(quick).toHaveCount(0);
  await expect(page.getByTestId("details-sheet").getByRole("heading", { name: "Sintel" })).toBeVisible();

  await page.keyboard.press("Control+k");
  await quick.getByRole("combobox").fill("langsam");
  await quick.getByRole("option", { name: "Langsamer Modus" }).click();
  await expect(page.getByTestId("global-speeds")).toContainText("Langsam");

  await page.getByRole("button", { name: "Schnellsuche" }).click();
  await quick.getByRole("combobox").fill("statist");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/statistics/);

  // typing a slash into a field is only a slash
  await page.goto("./#/torrents");
  await page.getByTestId("torrent-filter").fill("");
  await page.getByTestId("torrent-filter").press("/");
  await expect(quick).toHaveCount(0);
});

test("tells about a finished download and shows the speed in the title", async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await openTorrents(page);
  await expect(page).toHaveTitle(/^↓ .+ ↑ .+ · Schwarm$/);
  await page.goto("./#/settings?section=ui");
  await page.getByLabel("Tempo im Titel des Tabs").click();
  await expect(page).toHaveTitle("Schwarm");
  await page.getByLabel("Melden, wenn ein Download fertig ist").click();
  await expect(page.getByLabel("Melden, wenn ein Download fertig ist")).toBeChecked();

  const { hash } = await serverTorrent(page, "Sintel");
  await page.request.post("/__mock/finish", { data: { hash } });
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Fertig geladen" });
  await expect(toast).toContainText("Sintel");
  await toast.getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("details-sheet").getByRole("heading", { name: "Sintel" })).toBeVisible();
});

test("in the background a finished download is a notification of the system", async ({ page }) => {
  await page.addInitScript(() => {
    const shown: string[] = [];
    class Fake {
      static permission = "granted";
      static requestPermission = async () => "granted";
      constructor(title: string, options: { body: string }) {
        shown.push(`${title}: ${options.body}`);
      }
      close() {}
    }
    Object.assign(window, { Notification: Fake, shown });
    document.hasFocus = () => false;
  });
  await page.goto("./#/settings?section=ui");
  await page.getByLabel("Melden, wenn ein Download fertig ist").click();
  const { hash } = await serverTorrent(page, "Fedora");
  await page.request.post("/__mock/finish", { data: { hash } });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shown: string[] }).shown))
    .toEqual([expect.stringMatching(/^Fertig geladen: Fedora/)]);
});

test("the keys of the quick search do nothing on the login page", async ({ page }) => {
  await resetMock(page, { auth: true });
  await page.goto("./");
  await page.getByLabel("Benutzername").fill("admin");
  await page.getByLabel("Passwort").fill("adminadmin");
  await page.keyboard.press("Control+k");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  await expect(page.getByTestId("quick-search")).toHaveCount(0);
});
