import { describe, expect, it } from "vitest";
import { categorySavePath } from "./categories";

const categories = {
  Filme: { name: "Filme", savePath: "/media/filme" },
  "Filme/4K": { name: "Filme/4K", savePath: "" },
  Serien: { name: "Serien", savePath: "" },
  Musik: { name: "Musik", savePath: "musik/flac" },
};

describe("categorySavePath", () => {
  const path = (name: string) => categorySavePath(name, categories, "/downloads/");
  it("uses the folder of the category", () => expect(path("Filme")).toBe("/media/filme"));
  it("names the folder after the category, inside its parent's folder", () => {
    expect(path("Serien")).toBe("/downloads/Serien");
    expect(path("Filme/4K")).toBe("/media/filme/4K");
  });
  it("puts a relative folder below the default folder", () => expect(path("Musik")).toBe("/downloads/musik/flac"));
  it("is the default folder without a category", () => expect(path("")).toBe("/downloads/"));
  it("names the folder like qBittorrent 5.3 (toValidFileName in fs.cpp)", () => {
    // only Windows forbids these characters
    expect(path("Kino: Drama?")).toBe("/downloads/Kino: Drama?");
    expect(categorySavePath("Was?/Kino : Drama", {}, "D:\\Torrents")).toBe("D:\\Torrents\\Was\\Kino  Drama");
  });
  it("keeps Windows separators", () =>
    expect(categorySavePath("Serien", categories, "D:\\Torrents")).toBe("D:\\Torrents\\Serien"));
});
