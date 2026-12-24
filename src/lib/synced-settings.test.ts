import { expect, it } from "vitest";
import { readSynced } from "./synced-settings";

it("takes only what it knows from qBittorrent's store", () => {
  expect(readSynced(undefined)).toBeUndefined();
  expect(readSynced({ density: "compact", columns: ["name", "size"], titleSpeed: false, extra: 1 })).toEqual({
    density: "compact",
    columns: ["name", "size"],
    titleSpeed: false,
  });
  expect(readSynced({ density: "huge", columns: [1], addCategory: "Filme" })).toEqual({ addCategory: "Filme" });
});
