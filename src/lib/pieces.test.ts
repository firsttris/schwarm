import { expect, it } from "vitest";
import { availabilityColumns, availabilityRange } from "./pieces";

it("averages the pieces of a column against the most common piece", () => {
  expect(availabilityColumns([0, 2, 4, 4], 2)).toEqual([0.25, 1]);
  expect(availabilityColumns([1, 2], 100)).toEqual([0.5, 1]);
  expect(availabilityColumns([1, 2, 3], 2.9)).toHaveLength(2);
});

it("draws nothing without pieces, peers or room", () => {
  expect(availabilityColumns([], 10)).toEqual([]);
  expect(availabilityColumns([0, 0], 10)).toEqual([]);
  expect(availabilityColumns([1, 2], 0)).toEqual([]);
});

it("names the rarest and the most common piece, also of a very big torrent", () => {
  expect(availabilityRange([3, 0, 38])).toBe("0–38");
  expect(availabilityRange([2, 2])).toBe("2");
  expect(availabilityRange([])).toBe("0");
  expect(availabilityRange(new Array(500_000).fill(1))).toBe("1");
});
