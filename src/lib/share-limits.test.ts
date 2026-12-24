import { describe, expect, it } from "vitest";
import { common, type ShareLimits, shareFormFrom, shareFormValid, shareLimitsFrom } from "./share-limits";

const limits = (over: Partial<ShareLimits> = {}): ShareLimits => ({
  ratioLimit: -2,
  seedingTimeLimit: -2,
  inactiveSeedingTimeLimit: -2,
  shareLimitAction: "Default",
  shareLimitsMode: "Default",
  ...over,
});

describe("share limits form", () => {
  it("knows global, none and custom", () => {
    expect(shareFormFrom(limits()).mode).toBe("global");
    expect(shareFormFrom(limits({ ratioLimit: -1, seedingTimeLimit: -1, inactiveSeedingTimeLimit: -1 })).mode).toBe(
      "none",
    );
    expect(shareFormFrom(limits({ ratioLimit: 1.5 })).mode).toBe("custom");
  });

  it("keeps limits that follow the settings when another one is changed", () => {
    const form = shareFormFrom(limits({ ratioLimit: 1.5, shareLimitsMode: "MatchAny" }));
    form.ratio.text = "3,25";
    expect(shareLimitsFrom(form)).toEqual(limits({ ratioLimit: 3.25, shareLimitsMode: "MatchAny" }));
  });

  it("means no limit for unticked ones after switching to custom", () => {
    const form = shareFormFrom(limits());
    form.mode = "custom";
    expect(shareLimitsFrom(form)).toMatchObject({ ratioLimit: 2, seedingTimeLimit: -1, inactiveSeedingTimeLimit: -1 });
  });

  it("refuses an empty or negative number", () => {
    const form = shareFormFrom(limits({ ratioLimit: 1 }));
    form.ratio.text = "";
    expect(shareFormValid(form)).toBe(false);
    form.mode = "none";
    expect(shareFormValid(form)).toBe(true);
  });
});

it("finds the common value of several items", () => {
  expect(common([1, 1], (n) => n)).toBe(1);
  expect(common([1, 2], (n) => n)).toBeUndefined();
});
