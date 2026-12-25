import type { Page } from "@playwright/test";
import { expect, resetMock, test } from "./fixtures";

const heading = (page: Page) => page.getByRole("heading", { name: "Anmelden" });

async function fillLogin(page: Page) {
  await page.getByLabel("Benutzername").fill("admin");
  await page.getByLabel("Passwort").fill("adminadmin");
  await page.getByRole("button", { name: "Anmelden" }).click();
}

async function logIn(page: Page) {
  await resetMock(page, { auth: true });
  await page.goto("./");
  await fillLogin(page);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
}

async function logOut(page: Page) {
  await page.getByTestId("app-menu").click();
  await page.getByRole("menuitem", { name: "Abmelden" }).click();
}

const asOtherDevice = (page: Page, path: string, form: Record<string, string> = {}) =>
  page.request.post(`./api/v2/${path}`, { form });

test("a session that ends while something is typed: it is still there after the login", async ({ page }) => {
  await logIn(page);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const link = page.getByLabel("Magnet-Link oder URL");
  await link.fill("https://example.org/a.torrent");
  await asOtherDevice(page, "auth/logout");
  await expect(heading(page)).toBeVisible();

  // nothing below is within reach: not for the eye, a screen reader, the keyboard or Escape
  await expect(page.getByTestId("add-dialog")).toBeHidden();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("[data-sidebar=sidebar]").first()).toBeHidden();
  await expect(page.getByLabel("Benutzername")).toBeFocused();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const outside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest("[data-login-layer]"),
    );
    expect(outside).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(page).toHaveTitle("Schwarm");

  await fillLogin(page);
  await expect(heading(page)).toHaveCount(0);
  await expect(link).toHaveValue("https://example.org/a.torrent");
  await expect(page.getByTestId("offline-banner")).toHaveCount(0);
});

test("the figures go on after such a login", async ({ page }) => {
  await logIn(page);
  await asOtherDevice(page, "auth/logout");
  await expect(heading(page)).toBeVisible();
  await fillLogin(page);
  await page.waitForRequest("**/sync/maindata**");
  await page.waitForRequest("**/sync/maindata**");
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});

test("after a logout nothing of the session is left", async ({ page }) => {
  await logIn(page);
  await page.locator("[data-sidebar=sidebar]").getByRole("link", { name: "Filme" }).click();
  await expect(page).toHaveURL(/category=/);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await page.getByLabel("Magnet-Link oder URL").fill("https://example.org/secret.torrent");
  await page.keyboard.press("Escape");
  await logOut(page);
  await expect(heading(page)).toBeVisible();
  await expect(page).toHaveURL(/#\/torrents$/);
  expect(await page.locator("body").innerHTML()).not.toMatch(/debian|Filme|secret/);
  await fillLogin(page);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});

test("a logout that does not reach qBittorrent is not shown as one", async ({ page }) => {
  await logIn(page);
  await page.route("**/auth/logout", (route) => route.abort());
  await logOut(page);
  await expect(page.getByText("Du bist noch angemeldet")).toBeVisible();
  await expect(heading(page)).toHaveCount(0);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
});

test("a logout stays one where qBittorrent asks for no login", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  await logOut(page);
  await expect(heading(page)).toBeVisible();
  await page.waitForTimeout(4000); // longer than the login screen's question whether it is needed
  await expect(heading(page)).toBeVisible();
});

test("a login in another tab opens this one, a logout closes it", async ({ page, context }) => {
  await resetMock(page, { auth: true });
  await page.goto("./");
  await expect(heading(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto("./");
  await fillLogin(other);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible({ timeout: 10_000 });
  await logOut(other);
  await expect(heading(page)).toBeVisible();
  expect(await page.locator("body").innerHTML()).not.toContain("debian");
});

test("the login screen goes when no login is needed any more", async ({ page }) => {
  await resetMock(page, { auth: true });
  await page.goto("./");
  await expect(heading(page)).toBeVisible();
  await asOtherDevice(page, "auth/login", { username: "admin", password: "adminadmin" });
  await expect(page.getByTestId("torrent-row").first()).toBeVisible({ timeout: 10_000 });
});

test("too many wrong passwords", async ({ page }) => {
  await resetMock(page, { auth: true });
  await page.goto("./");
  for (let i = 0; i < 5; i++) await asOtherDevice(page, "auth/login", { username: "admin", password: "x" });
  await fillLogin(page);
  await expect(page.getByRole("alert")).toContainText("Zu viele Versuche");
});

test("a login with qBittorrent 5.0", async ({ page }) => {
  await resetMock(page, { auth: true, webapi: "2.11.2" });
  await page.goto("./");
  await page.getByLabel("Benutzername").fill("admin");
  await page.getByLabel("Passwort").fill("falsch");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("alert")).toHaveText("Benutzername oder Passwort stimmen nicht.");
  await fillLogin(page);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});
