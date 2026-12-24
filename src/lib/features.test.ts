import { expect, it } from "vitest";
import { supports } from "./features";

it("knows which qBittorrent can do what", () => {
  expect(supports("2.16.2", "pauseSession")).toBe(true);
  expect(supports("2.16.1", "pauseSession")).toBe(false);
  expect(supports("2.15.1", "comment")).toBe(true);
  expect(supports("2.11.2", "webSeeds")).toBe(false);
  expect(supports("2.11.4", "webSeeds")).toBe(true);
  expect(supports("3.0", "downloadFile")).toBe(true);
});
