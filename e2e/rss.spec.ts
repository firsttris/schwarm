import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

test("feeds: read an article, download it, add and rename a feed", async ({ page }) => {
  await page.goto("./#/rss");
  const feeds = page.getByTestId("feed-list");
  await expect(feeds.getByRole("button", { name: /Alle Artikel\s*14/ })).toBeVisible();
  await expect(page.locator("[data-sidebar=sidebar]").getByRole("listitem").filter({ hasText: "RSS" })).toContainText(
    "14",
  );

  await feeds.getByRole("button", { name: /^Ubuntu Releases/ }).click();
  const articles = page.getByTestId("article-list");
  await expect(articles.getByRole("button")).toHaveCount(3);
  await articles.getByRole("button", { name: /Ubuntu 26.04.1 LTS Desktop/ }).click();
  const view = page.getByTestId("article-view");
  await expect(view).toContainText("Erstes Point-Release");
  await expect(feeds.getByRole("button", { name: /^Ubuntu Releases\s*1/ })).toBeVisible();

  await view.getByRole("button", { name: "Laden" }).click();
  await expect(page.getByTestId("add-dialog").getByLabel("Magnet-Link oder URL")).toHaveValue(/dn=Ubuntu%2026\.04\.1/);
  await page.keyboard.press("Escape");

  await feeds.getByRole("button", { name: "Feed", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Feed hinzufügen" });
  await dialog.getByLabel("Adresse").fill("https://feeds.example.org/debian.xml");
  await dialog.getByLabel("Name").fill("Debian News");
  await dialog.getByLabel("Ordner").click();
  await page.getByRole("option", { name: "Linux" }).click();
  await dialog.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(feeds.getByRole("button", { name: "Debian News", exact: true })).toBeVisible();

  await feeds.getByRole("button", { name: "Aktionen für Debian News" }).click();
  await page.getByRole("menuitem", { name: "Umbenennen …" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Debian");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(feeds.getByRole("button", { name: "Debian", exact: true })).toBeVisible();

  await feeds.getByRole("button", { name: "Aktionen für Debian" }).click();
  await page.getByRole("menuitem", { name: "Entfernen" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Debian entfernen?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(feeds.getByRole("button", { name: "Debian", exact: true })).toHaveCount(0);

  await feeds.getByRole("button", { name: /^Alle Artikel/ }).click();
  await page.getByRole("button", { name: "Alle gelesen" }).click();
  await expect(feeds.getByRole("button", { name: /^Alle Artikel$/ })).toBeVisible();
});

test("rules: live preview, save, toggle, delete", async ({ page }) => {
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const editor = page.getByTestId("rule-editor");
  await expect(editor.getByLabel("Titel enthält", { exact: true })).toHaveValue("ubuntu 26.04 desktop amd64");
  const preview = page.getByTestId("rule-preview");
  // qBittorrent checks "enthält" before "enthält nicht": the arm64 image lacks "amd64" first
  await expect(preview).toContainText("fehlt: „amd64“");
  await expect(preview).toContainText("fehlt: „desktop“");
  await expect(page.getByTestId("rule-server-count")).toContainText("3 passende Artikel");
  await editor.getByLabel("Titel enthält", { exact: true }).fill("ubuntu desktop");
  await expect(preview).toContainText("ausgeschlossen: „arm64“");

  // the preview follows the input before saving
  await editor.getByLabel("Titel enthält", { exact: true }).fill("ubuntu server");
  await expect(preview.getByText("Ubuntu 26.04.1 LTS Server (amd64)").locator("..")).toContainText("Ubuntu Releases");
  await expect(preview).toContainText("fehlt: „server“");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("rule-server-count")).toContainText("1 passenden Artikel");

  const list = page.getByTestId("rule-list");
  await list.getByRole("switch", { name: "Fedora Workstation aktiv" }).click();
  await expect(list.getByRole("switch", { name: "Fedora Workstation aktiv" })).toBeChecked();

  await editor.getByRole("button", { name: "Ubuntu LTS löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(list).not.toContainText("Ubuntu LTS");
});

test("rules: from an article, export and import", async ({ page }) => {
  await page.goto("./#/rss");
  await page
    .getByTestId("article-list")
    .getByRole("button", { name: /Sprite Fright/ })
    .click();
  await page.getByRole("link", { name: "Regel daraus machen" }).click();
  const editor = page.getByTestId("rule-editor");
  await expect(editor.getByLabel("Name")).toHaveValue("Sprite Fright 2021 4K");
  await expect(editor.getByRole("button", { name: "Blender Open Movies" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("rule-preview")).toContainText("Sprite Fright");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("rule-list")).toContainText("Sprite Fright 2021 4K");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportieren" }).click();
  const file = await (await download).path();
  const exported = JSON.parse(await readFile(file, "utf8"));
  expect(Object.keys(exported)).toContain("Sprite Fright 2021 4K");

  await page.getByTestId("rules-import").setInputFiles({
    name: "rules.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ "Neu importiert": { mustContain: "linux", affectedFeeds: [] } })),
  });
  await expect(page.getByTestId("rule-list")).toContainText("Neu importiert");
});

test("phone: feeds as a list, article full width @phone", async ({ page }) => {
  await page.goto("./#/rss");
  await page
    .getByTestId("article-list")
    .getByRole("button", { name: /Night of the Living Dead/ })
    .click();
  await expect(page.getByTestId("article-view")).toContainText("Public-Domain-Klassiker");
  await page.getByRole("button", { name: "Zurück" }).click();
  await expect(page.getByTestId("article-list")).toBeVisible();
});

type Rules = Record<string, Record<string, unknown>>;
const rules = async (page: Page) => (await (await page.request.get("./api/v2/rss/rules")).json()) as Rules;
const setRule = (page: Page, ruleName: string, def: unknown) =>
  page.request.post("./api/v2/rss/setRule", { form: { ruleName, ruleDef: JSON.stringify(def) } });

test("a rule never replaces another one with the same name", async ({ page }) => {
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const editor = page.getByTestId("rule-editor");
  const before = await rules(page);
  await editor.getByLabel("Name").fill("Fedora Workstation");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(editor.getByRole("alert")).toHaveText("Diesen Namen hat schon eine andere Regel.");
  expect(await rules(page)).toEqual(before);

  await page.getByRole("button", { name: "Neue Regel" }).click();
  await editor.getByLabel("Name").fill("Fedora Workstation");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(editor.getByRole("alert")).toBeVisible();
  expect(await rules(page)).toEqual(before);

  // a free name saves it
  await editor.getByLabel("Name").fill("Fedora Server");
  await expect(editor.getByRole("alert")).toHaveCount(0);
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("rule-list")).toContainText("Fedora Server");
});

test("a rule made from an article gets a free name", async ({ page }) => {
  await setRule(page, "Sprite Fright 2021", { mustContain: "x" });
  await page.goto("./#/rss?view=rules&suggest=Sprite%20Fright%202021");
  await expect(page.getByTestId("rule-editor").getByLabel("Name")).toHaveValue("Sprite Fright 2021 (2)");
});

test("renaming a rule keeps its history", async ({ page }) => {
  await setRule(page, "Serie", { mustContain: "a", smartFilter: true, previouslyMatchedEpisodes: ["1x1"] });
  await page.goto("./#/rss?view=rules&rule=Serie");
  const editor = page.getByTestId("rule-editor");
  await editor.getByLabel("Name").fill("Serie neu");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("rule-list")).toContainText("Serie neu");
  const now = await rules(page);
  expect(now.Serie).toBeUndefined();
  expect(now["Serie neu"]!.previouslyMatchedEpisodes).toEqual(["1x1"]);
});

test("a cloned rule starts off, without the episodes and last match of the original", async ({ page }) => {
  await setRule(page, "Serie", {
    enabled: true,
    mustContain: "show a",
    smartFilter: true,
    lastMatch: "Fri, 01 Jan 2100 00:00:00 +0000",
    ignoreDays: 7,
    previouslyMatchedEpisodes: ["1x1", "1x2"],
  });
  await page.goto("./#/rss?view=rules&rule=Serie");
  const editor = page.getByTestId("rule-editor");
  await editor.getByRole("button", { name: "Klonen" }).click();
  await editor.getByLabel("Titel enthält", { exact: true }).fill("show b");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByTestId("rule-list")).toContainText("Serie (Kopie)");
  expect((await rules(page))["Serie (Kopie)"]).toMatchObject({
    enabled: false,
    mustContain: "show b",
    ignoreDays: 7,
    previouslyMatchedEpisodes: [],
    lastMatch: "",
  });
});

test("a rule adds stopped, at once, or as in the settings", async ({ page }) => {
  await setRule(page, "Serie", { mustContain: "a" });
  await page.goto("./#/rss?view=rules&rule=Serie");
  const editor = page.getByTestId("rule-editor");
  const stopped = async () => ((await rules(page)).Serie!.torrentParams as Record<string, unknown>).stopped;
  const choice = editor.getByRole("combobox", { name: "Nach dem Hinzufügen" });
  await expect(choice).toHaveText("Wie in den Einstellungen");
  await editor.getByLabel("Titel enthält", { exact: true }).fill("b");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(async () => (await rules(page)).Serie!.mustContain).toBe("b");
  expect(await stopped()).toBeUndefined();

  for (const [name, value] of [
    ["Sofort starten", false],
    ["Gestoppt hinzufügen", true],
  ] as const) {
    await choice.click();
    await page.getByRole("option", { name }).click();
    await editor.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(stopped).toBe(value);
  }
});

test("unsaved text stays when another rule is switched", async ({ page }) => {
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const must = page.getByTestId("rule-editor").getByLabel("Titel enthält", { exact: true });
  await must.fill("my long unsaved text");
  const reloaded = page.waitForResponse("**/rss/setRule").then(() => page.waitForResponse("**/rss/rules"));
  await page.getByTestId("rule-list").getByRole("switch", { name: "Fedora Workstation aktiv" }).click();
  await reloaded;
  await expect.poll(async () => (await rules(page))["Fedora Workstation"]!.enabled).toBe(true);
  await expect(must).toHaveValue("my long unsaved text");
});

test("episodes matched while the page is open are kept", async ({ page }) => {
  const def = { enabled: true, mustContain: "a", smartFilter: true, previouslyMatchedEpisodes: ["1x1"] };
  await setRule(page, "Serie", def);
  await page.goto("./#/rss?view=rules&rule=Serie");
  const editor = page.getByTestId("rule-editor");
  await expect(editor.getByLabel("Name")).toHaveValue("Serie");
  // qBittorrent matches an episode meanwhile
  await setRule(page, "Serie", { ...def, previouslyMatchedEpisodes: ["1x1", "1x2"] });
  await page.getByTestId("rule-list").getByRole("switch", { name: "Serie aktiv" }).click();
  await expect.poll(async () => (await rules(page)).Serie!.enabled).toBe(false);
  expect((await rules(page)).Serie!.previouslyMatchedEpisodes).toEqual(["1x1", "1x2"]);

  await setRule(page, "Serie", { ...def, previouslyMatchedEpisodes: ["1x1", "1x2", "1x3"] });
  await editor.getByLabel("Titel enthält", { exact: true }).fill("b");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(async () => (await rules(page)).Serie!.mustContain).toBe("b");
  expect((await rules(page)).Serie!.previouslyMatchedEpisodes).toEqual(["1x1", "1x2", "1x3"]);
});

test("a rule that could not be saved stays in the editor", async ({ page }) => {
  await page.route("**/rss/setRule", (r) => r.fulfill({ status: 500, body: "nope" }));
  await page.goto("./#/rss?view=rules&suggest=Sprite%20Fright%202021");
  const editor = page.getByTestId("rule-editor");
  await expect(editor.getByLabel("Name")).toHaveValue("Sprite Fright 2021");
  await editor.getByLabel("Titel enthält", { exact: true }).fill("sprite");
  const reloaded = page.waitForResponse("**/rss/setRule").then(() => page.waitForResponse("**/rss/rules"));
  await editor.getByRole("button", { name: "Speichern" }).click();
  await reloaded;
  await expect(page.getByText("nope")).toBeVisible();
  await expect(editor.getByLabel("Titel enthält", { exact: true })).toHaveValue("sprite");
});

test("rules from before qBittorrent 4.6 keep their folder and category", async ({ page }) => {
  await page.goto("./#/rss?view=rules");
  await page.getByTestId("rules-import").setInputFiles({
    name: "rules.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        Alt: { mustContain: "x", affectedFeeds: "https://x.org/rss", savePath: "/data/tv", assignedCategory: "tv" },
      }),
    ),
  });
  await expect(page.getByTestId("rule-list")).toContainText("Alt");
  expect((await rules(page)).Alt).toMatchObject({
    affectedFeeds: ["https://x.org/rss"],
    torrentParams: { save_path: "/data/tv", category: "tv" },
  });
});

test("the preview says when an expression can't be checked here", async ({ page }) => {
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const editor = page.getByTestId("rule-editor");
  await editor.getByRole("checkbox", { name: /Regulär|Regex/ }).click();
  await editor.getByLabel("Titel enthält", { exact: true }).fill("(?>ubuntu)");
  await expect(page.getByTestId("rule-preview")).toContainText("lässt sich hier nicht prüfen");
});

test("feeds and folders can be managed on the phone @phone", async ({ page }) => {
  await page.goto("./#/rss");
  await expect(page.getByTestId("article-list")).toBeVisible();
  const items = async () => Object.keys(await (await page.request.get("./api/v2/rss/items")).json());
  const all = page.getByRole("button", { name: "Aktionen für Alle Artikel" });
  expect((await all.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await all.click();
  await page.getByRole("menuitem", { name: "Ordner anlegen" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Serien");
  await page.getByRole("dialog").getByRole("button", { name: "Hinzufügen" }).click();
  await expect.poll(items).toContain("Serien");

  await page.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Serien" }).click();
  await page.getByRole("button", { name: "Aktionen für Serien" }).click();
  await page.getByRole("menuitem", { name: "Entfernen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await expect.poll(items).not.toContain("Serien");
});

test("other pages ask rarely for the articles", async ({ page }) => {
  await page.clock.install();
  let asked = 0;
  await page.route("**/rss/items*", (r) => {
    asked++;
    return r.continue();
  });
  await page.goto("./#/torrents");
  await expect.poll(() => asked).toBe(1);
  for (let i = 0; i < 4; i++) await page.clock.runFor(30_000);
  expect(asked).toBe(1);
});

test("the menus of feeds are visible where nothing can hover", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    locale: "de-DE",
    viewport: { width: 1180, height: 820 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./#/rss");
  const menus = page.getByTestId("feed-list").getByRole("button", { name: /^Aktionen für/ });
  await expect(menus.first()).toBeVisible();
  for (const menu of await menus.all()) await expect(menu).toHaveCSS("opacity", "1");
  await context.close();
});

test("importing asks before it replaces rules", async ({ page }) => {
  await page.goto("./#/rss?view=rules");
  const before = await rules(page);
  const list = page.getByTestId("rule-list");
  const dialog = page.getByRole("alertdialog");
  const importFile = () =>
    page.getByTestId("rules-import").setInputFiles({
      name: "rules.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ "Ubuntu LTS": { mustContain: "imported" }, "Ubuntu LTS (2)": { mustContain: "second" } }),
      ),
    });

  await importFile();
  await expect(dialog).toContainText("Ubuntu LTS");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  expect(await rules(page)).toEqual(before);

  // the free name is not the one of another rule in the file
  await importFile();
  await dialog.getByRole("button", { name: "Beide behalten" }).click();
  await expect(list).toContainText("Ubuntu LTS (3)");
  let now = await rules(page);
  expect(now["Ubuntu LTS"]).toEqual(before["Ubuntu LTS"]);
  expect(now["Ubuntu LTS (2)"]!.mustContain).toBe("second");
  expect(now["Ubuntu LTS (3)"]!.mustContain).toBe("imported");

  await importFile();
  await expect(dialog).toContainText("Ubuntu LTS, Ubuntu LTS (2)");
  await dialog.getByRole("button", { name: "Ersetzen" }).click();
  await expect.poll(async () => (await rules(page))["Ubuntu LTS"]!.mustContain).toBe("imported");
  now = await rules(page);
  expect(Object.keys(now)).toHaveLength(Object.keys(before).length + 2);
});

for (const kind of ["new", "renamed"]) {
  test(`text typed while a ${kind} rule is saved stays`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/rss/setRule", async (r) => {
      await held;
      await r.continue();
    });
    await page.goto(kind === "new" ? "./#/rss?view=rules" : "./#/rss?view=rules&rule=Ubuntu%20LTS");
    if (kind === "new") await page.getByRole("button", { name: "Neue Regel" }).click();
    const editor = page.getByTestId("rule-editor");
    const must = editor.getByLabel("Titel enthält", { exact: true });
    await editor.getByLabel("Name").fill("Serie");
    await editor.getByRole("button", { name: "Speichern" }).click();
    await must.fill("typed meanwhile");
    release();
    await expect(page.getByTestId("rule-list").getByRole("button", { name: /^Serie/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(must).toHaveValue("typed meanwhile");
    await editor.getByRole("button", { name: "Speichern" }).click();
    await expect.poll(async () => (await rules(page)).Serie!.mustContain).toBe("typed meanwhile");
  });
}

test("saving a rule does not pull back from another one opened meanwhile", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/rss/setRule", async (r) => {
    await held;
    await r.continue();
  });
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const name = page.getByTestId("rule-editor").getByLabel("Name");
  await name.fill("Serie");
  await page.getByTestId("rule-editor").getByRole("button", { name: "Speichern" }).click();
  await page.getByTestId("rule-list").getByText("Fedora Workstation").click();
  await expect(name).toHaveValue("Fedora Workstation");
  release();
  await expect(page.getByTestId("rule-list")).toContainText("Serie");
  await expect(name).toHaveValue("Fedora Workstation");
});

test("a rule with a folder of its own turns off the automatic folder", async ({ page }) => {
  await setRule(page, "Serie", { mustContain: "a", torrentParams: { use_auto_tmm: true } });
  await page.goto("./#/rss?view=rules&rule=Serie");
  const editor = page.getByTestId("rule-editor");
  const params = async () => (await rules(page)).Serie!.torrentParams as Record<string, unknown>;
  await editor.getByLabel("Titel enthält", { exact: true }).fill("b");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(async () => (await rules(page)).Serie!.mustContain).toBe("b");
  expect((await params()).use_auto_tmm).toBe(true);
  await editor.getByLabel("Speichern in").fill("/data/tv");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(async () => (await params()).save_path).toBe("/data/tv");
  expect((await params()).use_auto_tmm).toBe(false);
});

test("a feed that could not be renamed stays selected", async ({ page }) => {
  await page.goto("./#/rss");
  const list = page.getByTestId("feed-list");
  const feed = list.locator("button[title]").first();
  const name = (await feed.locator("span.truncate").textContent())!;
  await feed.click();
  await expect(page.getByTestId("article-list").getByRole("button").first()).toBeVisible();
  await page.route("**/rss/moveItem", (r) => r.fulfill({ status: 409, body: "taken" }));
  await list.getByRole("button", { name: `Aktionen für ${name}` }).click();
  await page.getByRole("menuitem", { name: "Umbenennen" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Anders");
  await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("taken")).toBeVisible();
  await expect(page.getByTestId("article-list").getByRole("button").first()).toBeVisible();
});

test("choosing the original while its clone is open goes back to the original", async ({ page }) => {
  await page.goto("./#/rss?view=rules&rule=Ubuntu%20LTS");
  const editor = page.getByTestId("rule-editor");
  await editor.getByRole("button", { name: "Klonen" }).click();
  await expect(editor.getByLabel("Name")).toHaveValue("Ubuntu LTS (Kopie)");
  await page
    .getByTestId("rule-list")
    .getByRole("button", { name: /^Ubuntu LTS/ })
    .click();
  await expect(editor.getByLabel("Name")).toHaveValue("Ubuntu LTS");
  await editor.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText(/gespeichert/i).first()).toBeVisible();
  const names = Object.keys(await rules(page));
  expect(names).toContain("Ubuntu LTS");
  expect(names).not.toContain("Ubuntu LTS (Kopie)");
});
