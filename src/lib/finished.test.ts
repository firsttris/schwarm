import { expect, it } from "vitest";
import type { Torrent } from "@/api/schemas";
import { newlyFinished } from "./finished";

const t = (hash: string, completion_on: number) => ({ hash, completion_on }) as Torrent;

it("reports a torrent once, when its download finishes", () => {
  const seen = new Map<string, boolean>();
  expect(newlyFinished([t("a", -1), t("b", 100)], seen)).toEqual([]);
  expect(newlyFinished([t("a", 200), t("b", 100), t("c", 200)], seen).map((x) => x.hash)).toEqual(["a"]);
  expect(newlyFinished([t("a", 200)], seen)).toEqual([]);
  expect([...seen.keys()]).toEqual(["a"]);
});
