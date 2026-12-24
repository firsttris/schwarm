import { describe, expect, it } from "vitest";
import type { Torrent } from "@/api/schemas";
import { queueMoves } from "./queue";

const names = ["a", "b", "c", "d", "e", "f"];
const torrents = [...names.map((hash, i) => ({ hash, priority: i + 1 })), { hash: "done", priority: 0 }] as Torrent[];

/** What qBittorrent makes of the requests: several torrents keep their order. */
function apply(moves: ReturnType<typeof queueMoves>): string {
  let order = [...names];
  for (const { where, hashes } of moves) {
    const set = new Set(hashes);
    const picked = order.filter((h) => set.has(h));
    const others = order.filter((h) => !set.has(h));
    order = where === "top" ? [...picked, ...others] : [...others, ...picked];
  }
  return order.join("");
}

describe("queueMoves", () => {
  it("moves one torrent up or down with one request", () => {
    const up = queueMoves(torrents, ["e"], "b", false);
    expect(up).toHaveLength(1);
    expect(apply(up)).toBe("aebcdf");
    const down = queueMoves(torrents, ["b"], "e", true);
    expect(down).toHaveLength(1);
    expect(apply(down)).toBe("acdebf");
  });

  it("collects torrents from above and below", () => {
    const moves = queueMoves(torrents, ["a", "f"], "c", true);
    expect(moves).toHaveLength(2);
    expect(apply(moves)).toBe("bcafde");
  });

  it("does nothing without a change, on itself or on a finished torrent", () => {
    expect(queueMoves(torrents, ["b"], "a", true)).toEqual([]);
    expect(queueMoves(torrents, ["b"], "b", true)).toEqual([]);
    expect(queueMoves(torrents, ["b"], "done", true)).toEqual([]);
    expect(queueMoves(torrents, ["done"], "b", true)).toEqual([]);
  });
});
