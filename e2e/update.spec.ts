import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { test } from "./site";

// Plain http on the LAN: no service worker, so the files of the old version are gone at once
test.use({ serviceWorkers: "block" });

/** Older Chrome keeps the failure until the page is loaded again, which the first click then does. */
async function tryAgain(page: Page, button: string, result: Locator) {
  let loads = 0;
  page.on("load", () => loads++);
  await page.getByRole("button", { name: button }).click();
  await expect.poll(async () => loads > 0 || (await result.isVisible())).toBe(true);
  if (loads) await page.getByRole("button", { name: button }).click();
  await expect(result).toBeVisible();
}

test("a tab from before an update takes the new version by itself", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  site.update();
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Hinzufügen" }).click()]);
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByTestId("add-dialog")).toBeVisible();
});

test("but not while something typed would get lost", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  const filter = page.getByTestId("torrent-filter");
  await filter.fill("debian");
  site.update();
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("Schwarm wurde aktualisiert")).toBeVisible();
  await expect(filter).toHaveValue("debian");
  // the same for the details; the list stays
  await page
    .getByTestId("torrent-row")
    .getByRole("button", { name: /^debian/ })
    .first()
    .click();
  await expect(page).not.toHaveURL(/torrent=/);
  await expect(page.getByTestId("torrent-row")).toHaveCount(1);
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Neu laden" }).click()]);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
});

test("a link that was dropped is not thrown away by a reload", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  site.update();
  await page.evaluate(() => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/uri-list", "magnet:?xt=urn:btih:1");
    for (const type of ["dragenter", "drop"]) window.dispatchEvent(new DragEvent(type, { dataTransfer }));
  });
  await expect(page.getByText("Schwarm wurde aktualisiert")).toBeVisible();
});

test("a dialog that can't be loaded for want of a connection works at the next try", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  await page.route("**/assets/add-torrent-dialog-*", (route) => route.abort());
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByText("Das konnte nicht geladen werden")).toBeVisible();
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
  await page.unroute("**/assets/add-torrent-dialog-*");
  await tryAgain(page, "Hinzufügen", page.getByTestId("add-dialog"));
});

test("a file that fails twice: reload, but only after asking when something was typed", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  await page.route("**/assets/add-torrent-dialog-*", (route) => route.abort());
  const add = page.getByRole("button", { name: "Hinzufügen" });
  await add.click();
  await expect(page.getByText("Das konnte nicht geladen werden")).toBeVisible();
  await page.getByTestId("torrent-filter").fill("debian");
  await add.click();
  const reload = page.getByRole("button", { name: "Neu laden" });
  await expect(reload).toBeVisible();
  await expect(page.getByTestId("torrent-filter")).toHaveValue("debian");
  await Promise.all([page.waitForEvent("load"), reload.click()]);
  await expect(page.getByTestId("torrent-row")).toHaveCount(10);
  // nothing typed now
  await add.click();
  await expect(page.getByText("Das konnte nicht geladen werden")).toBeVisible();
  await Promise.all([page.waitForEvent("load"), add.click()]);
});

test("a part of a page says so in its place", async ({ page, site }) => {
  await page.goto(`${site.url}#/rss`);
  await page.route("**/assets/rules-view-*", (route) => route.abort());
  await page.getByRole("tab", { name: "Auto-Downloader" }).click();
  await expect(page.getByTestId("problem")).toContainText("Das konnte nicht geladen werden");
  await page.unroute("**/assets/rules-view-*");
  await page.getByRole("button", { name: "Noch einmal versuchen" }).click();
  await expect(page.getByTestId("problem")).toHaveCount(0);
  await expect(page.getByText("Ubuntu LTS").first()).toBeVisible();
});

test("a page that breaks: a message in the user's language, the rest of the app stays", async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
  await page.route("**/assets/statistics-*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "throw new Error('broken')" }),
  );
  const sidebar = page.locator("[data-sidebar=sidebar]");
  await sidebar.getByRole("link", { name: "Statistik" }).click();
  await expect(page.getByTestId("problem")).toContainText("Das lässt sich gerade nicht anzeigen");
  await sidebar.getByRole("link", { name: "Alle" }).click();
  await expect(page.getByTestId("torrent-row").first()).toBeVisible();
});
