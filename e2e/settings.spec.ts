import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function serverPrefs(page: Page): Promise<Record<string, unknown>> {
  const res = await page.request.get("./api/v2/app/preferences");
  return (await res.json()) as Record<string, unknown>;
}

const pref = (page: Page, key: string) => page.locator(`[data-pref="${key}"]`);

test("collects changes and saves them in one setPreferences call", async ({ page }) => {
  await page.goto("./#/settings?section=speed");
  await expect(page.getByRole("heading", { name: "Tempo" })).toBeVisible();
  const saveBar = page.getByTestId("save-bar");
  await expect(saveBar).toHaveCount(0);

  await page.getByRole("link", { name: "Downloads" }).click();
  await page.getByLabel("Standardordner").fill("/data/torrents");
  await expect(saveBar).toContainText("1 Änderung nicht gespeichert");

  // the draft survives a change of section
  await page.getByRole("link", { name: "Verbindung" }).click();
  await page.getByLabel("Verbindungen insgesamt höchstens").fill("300");
  await expect(saveBar).toContainText("2 Änderungen nicht gespeichert");

  await saveBar.getByRole("button", { name: "Speichern" }).click();
  await expect(saveBar).toHaveCount(0);
  const prefs = await serverPrefs(page);
  expect(prefs.save_path).toBe("/data/torrents");
  expect(prefs.max_connec).toBe(300);
});

test("discards changes", async ({ page }) => {
  await page.goto("./#/settings?section=downloads");
  const input = page.getByLabel("Standardordner");
  await expect(input).toHaveValue("/downloads");
  await input.fill("/somewhere");
  await page.getByTestId("save-bar").getByRole("button", { name: "Verwerfen" }).click();
  await expect(input).toHaveValue("/downloads");
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
  expect((await serverPrefs(page)).save_path).toBe("/downloads");
});

test("locks what a VPN container sets until asked", async ({ page }) => {
  await page.goto("./#/settings?section=connection");
  await expect(page.getByTestId("vpn-note")).toContainText("tun0");
  const port = page.getByLabel("Port für eingehende Verbindungen");
  await expect(port).toBeDisabled();
  await expect(page.getByLabel("Verbindungen insgesamt höchstens")).toBeEnabled();
  await page.getByRole("button", { name: "Trotzdem ändern" }).click();
  await expect(port).toBeEnabled();
  await port.fill("6881");
  await page.getByTestId("save-bar").getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
  expect((await serverPrefs(page)).listen_port).toBe(6881);
});

test("finds every option by German, English or key", async ({ page }) => {
  await page.goto("./#/settings?section=all");
  const search = page.getByTestId("prefs-search");
  await search.fill("port");
  await expect(pref(page, "listen_port")).toBeVisible();
  await expect(page.getByTestId("prefs-group-connection")).toBeVisible();
  await expect(pref(page, "save_path")).toHaveCount(0);

  await search.fill("web_ui_username");
  await expect(page.locator("[data-pref]")).toHaveCount(1);
  await pref(page, "web_ui_username").getByRole("textbox").fill("tristan");
  await page.getByTestId("save-bar").getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
  expect((await serverPrefs(page)).web_ui_username).toBe("tristan");
});

test("speed limits are shown in MB/s and stored in bytes per second", async ({ page }) => {
  await page.goto("./#/settings?section=speed");
  const limit = pref(page, "dl_limit").getByRole("textbox");
  await limit.fill("2,5");
  await page.getByTestId("save-bar").getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
  expect((await serverPrefs(page)).dl_limit).toBe(2_500_000);
});

test("phone: section picker and save bar above the navigation @phone", async ({ page }) => {
  await page.goto("./#/settings");
  await expect(page.getByRole("heading", { name: "Downloads" })).toBeVisible();
  await page.getByLabel("Standardordner").fill("/data");
  const bar = page.getByTestId("save-bar");
  await expect(bar).toBeVisible();
  const barBox = await bar.getByRole("button", { name: "Speichern" }).boundingBox();
  const navBox = await page.getByRole("navigation", { name: "Hauptmenü" }).boundingBox();
  expect((barBox?.y ?? 0) + (barBox?.height ?? 0)).toBeLessThanOrEqual(navBox?.y ?? 0);
});

test("API key: generate, copy, rotate and delete, each after asking", async ({ page }) => {
  await page.goto("./#/settings?section=system");
  const box = page.getByTestId("api-key");
  await expect(box).toContainText("Noch kein Schlüssel");

  await box.getByRole("button", { name: "Schlüssel erzeugen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Schlüssel erzeugen" }).click();
  const first = String((await serverPrefs(page)).web_ui_api_key);
  expect(first).toMatch(/^qbt_[A-Za-z0-9]{28}$/);
  // shown masked: the start and the last six signs
  await expect(box.locator("code")).toHaveText(`qbt_${"•".repeat(22)}${first.slice(-6)}`);
  await expect(box).not.toContainText(first.slice(4, 20));

  await box.getByRole("button", { name: "Neuen Schlüssel erzeugen" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("funktioniert sofort nicht mehr");
  await confirm.getByRole("button", { name: "Neuen Schlüssel erzeugen" }).click();
  await expect.poll(async () => (await serverPrefs(page)).web_ui_api_key).not.toBe(first);

  await box.getByRole("button", { name: "API-Schlüssel löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(box).toContainText("Noch kein Schlüssel");
  expect((await serverPrefs(page)).web_ui_api_key).toBe("");
});

test("test email: only with saved mail settings, result in the log", async ({ page }) => {
  await page.goto("./#/settings?section=all");
  await page.getByTestId("prefs-search").fill("mail");
  const send = page.getByRole("button", { name: "Test-E-Mail senden" });
  await expect(send).toBeEnabled();

  await pref(page, "mail_notification_email").getByRole("textbox").fill("ich@example.org");
  await expect(send).toBeDisabled();
  await expect(page.getByText("Erst speichern")).toBeVisible();
  await page.getByTestId("save-bar").getByRole("button", { name: "Speichern" }).click();
  await expect(send).toBeEnabled();
  await send.click();
  await expect(page.getByText("qBittorrent verschickt eine Test-E-Mail")).toBeVisible();

  await page.goto("./#/settings?section=log");
  await expect(page.getByTestId("log-list")).toContainText("Sending test email to ich@example.org");
});

const saveBar = (page: Page) => page.getByTestId("save-bar").getByRole("button", { name: "Speichern" });
const setPrefs = (page: Page, prefs: unknown) =>
  page.request.post("./api/v2/app/setPreferences", { form: { json: JSON.stringify(prefs) } });
const openPref = async (page: Page, key: string) => {
  await page.goto("./#/settings?section=all");
  await page.getByTestId("prefs-search").fill(key);
};

test("the hour of the schedule is saved without touching the minute", async ({ page }) => {
  await setPrefs(page, { scheduler_enabled: true });
  await page.goto("./#/settings?section=speed");
  await pref(page, "schedule_from_hour").getByRole("textbox").fill("3");
  await saveBar(page).click();
  await expect.poll(async () => (await serverPrefs(page)).schedule_from_hour).toBe(3);
});

test("an emptied or impossible port can't be saved", async ({ page }) => {
  await openPref(page, "web_ui_port");
  const field = pref(page, "web_ui_port");
  const input = field.getByRole("textbox");
  await expect(input).toHaveValue("8080");
  await input.press("End");
  for (let i = 0; i < 4; i++) await input.press("Backspace");
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(field).toContainText("Bitte eine Zahl von 1 bis 65535 eingeben.");
  await expect(saveBar(page)).toBeDisabled();
  await input.fill("70000");
  await expect(saveBar(page)).toBeDisabled();
  await input.fill("8080");
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
});

test("asks before a change that can cut off this page", async ({ page }) => {
  await openPref(page, "web_ui_port");
  await pref(page, "web_ui_port").getByRole("textbox").fill("9090");
  await saveBar(page).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("8080 → 9090");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  expect((await serverPrefs(page)).web_ui_port).toBe(8080);
  await saveBar(page).click();
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(async () => (await serverPrefs(page)).web_ui_port).toBe(9090);
});

test("a typed and removed password is no change", async ({ page }) => {
  await openPref(page, "web_ui_password");
  const input = pref(page, "web_ui_password").locator("input");
  await input.fill("x");
  await expect(page.getByTestId("save-bar")).toBeVisible();
  await input.fill("");
  await expect(page.getByTestId("save-bar")).toHaveCount(0);
});

test("a share limit starts with a value when it is switched on", async ({ page }) => {
  await setPrefs(page, { max_ratio_enabled: false });
  await page.goto("./#/settings?section=seeding");
  await pref(page, "max_ratio_enabled").getByRole("switch").click();
  await expect(pref(page, "max_ratio").getByRole("textbox")).toHaveValue("1");
  await saveBar(page).click();
  await expect.poll(async () => (await serverPrefs(page)).max_ratio).toBe(1);
});

test("a change made while saving is kept", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/app/setPreferences", async (r) => {
    await held;
    await r.continue();
  });
  await page.goto("./#/settings?section=connection");
  await page.getByLabel("Verbindungen insgesamt höchstens").fill("300");
  await saveBar(page).click();
  const uploads = pref(page, "max_uploads").getByRole("textbox");
  await uploads.fill("77");
  release();
  await expect.poll(async () => (await serverPrefs(page)).max_connec).toBe(300);
  await expect(page.getByTestId("save-bar")).toContainText("1 ");
  await expect(uploads).toHaveValue("77");
});

test("monitored folders: typing over the path of another one keeps both", async ({ page }) => {
  await setPrefs(page, { scan_dirs: { "/watch": 0, "/watch2": 1 } });
  await openPref(page, "scan_dirs");
  const rows = pref(page, "scan_dirs").getByLabel("Überwachter Ordner");
  await expect(rows).toHaveCount(2);
  await rows.nth(1).press("End");
  await rows.nth(1).press("Backspace");
  await expect(rows).toHaveCount(2);
  await expect(saveBar(page)).toBeDisabled();
  await page.keyboard.type("-tv");
  await saveBar(page).click();
  await expect.poll(async () => (await serverPrefs(page)).scan_dirs).toEqual({ "/watch": 0, "/watch-tv": 1 });
});

test("a category folder is only saved when it was changed here", async ({ page }) => {
  await page.goto("./#/settings?section=downloads");
  const input = page.locator("input[id^='cat-']").first();
  const name = (await input.getAttribute("id"))!.slice(4);
  await input.focus();
  await page.request.post("./api/v2/torrents/editCategory", { form: { category: name, savePath: "/from/elsewhere" } });
  await page.waitForResponse("**/sync/maindata*");
  await input.blur();
  await expect(input).toHaveValue("/from/elsewhere");
  const { categories } = await (await page.request.get("./api/v2/sync/maindata?rid=0")).json();
  expect(categories[name].savePath).toBe("/from/elsewhere");
});

test("settings that did not load show no empty options", async ({ page }) => {
  await page.route("**/app/preferences", (r) => r.fulfill({ status: 500, body: "nope" }));
  await page.goto("./#/settings?section=connection");
  await expect(page.getByRole("alert")).toContainText("Die Einstellungen ließen sich nicht laden.", {
    timeout: 15_000,
  });
  await expect(page.locator("[data-pref]")).toHaveCount(0);
  await page.unroute("**/app/preferences");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(pref(page, "max_connec")).toBeVisible();
});
