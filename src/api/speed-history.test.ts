import { expect, it } from "vitest";
import type { MaindataState } from "./maindata";
import { keptSamples, recordSpeeds, speedHistory } from "./speed-history";

const poll = (t: number, speeds: Record<string, [number, number]>) =>
  recordSpeeds(
    {
      serverState: { dl_info_speed: 9, up_info_speed: 1 },
      torrents: Object.fromEntries(
        Object.entries(speeds).map(([hash, [dlspeed, upspeed]]) => [hash, { hash, dlspeed, upspeed }]),
      ) as unknown as MaindataState["torrents"],
    },
    t,
  );

it("keeps five minutes, and of idle torrents nothing", () => {
  poll(1000, { a: [0, 0], b: [5, 0] });
  poll(2000, { a: [0, 3], b: [0, 0] });
  poll(3000, { a: [0, 0], b: [0, 0] });
  expect(speedHistory()).toEqual([1000, 2000, 3000].map((t) => ({ t, dl: 9, up: 1 })));
  // the gaps are drawn as 0
  expect(speedHistory("a")).toEqual([
    { t: 1000, dl: 0, up: 0 },
    { t: 2000, dl: 0, up: 3 },
    { t: 3000, dl: 0, up: 0 },
  ]);
  expect([keptSamples("a"), keptSamples("b"), keptSamples("idle")]).toEqual([1, 1, 0]);

  // b leaves the list, a's sample gets too old
  poll(303_000, { a: [0, 0] });
  expect([keptSamples("a"), keptSamples("b")]).toEqual([0, 0]);
  expect(speedHistory("a").map((s) => s.t)).toEqual([3000, 303_000]);
});
