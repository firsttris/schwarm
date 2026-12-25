import { describe, expect, it } from "vitest";
import { rangeWith } from "./virtual";

const range = { startIndex: 10, endIndex: 12, overscan: 1, count: 100 };

describe("rangeWith", () => {
  it("adds a row out of sight with its neighbours, in order", () => {
    expect(rangeWith(range, 50)).toEqual([9, 10, 11, 12, 13, 49, 50, 51]);
    expect(rangeWith(range, 0)).toEqual([0, 1, 9, 10, 11, 12, 13]);
    expect(rangeWith(range, 99)).toEqual([9, 10, 11, 12, 13, 98, 99]);
  });

  it("changes nothing for a row in sight, none, or one that is gone", () => {
    for (const index of [11, -1, 100]) expect(rangeWith(range, index)).toEqual([9, 10, 11, 12, 13]);
  });
});
