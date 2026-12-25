import { expect, it } from "vitest";
import { createSaver, readSynced, reconcile, type SyncedSettings } from "./synced-settings";

it("takes only what it knows from qBittorrent's store", () => {
  expect(readSynced(undefined)).toBeUndefined();
  expect(readSynced({ density: "compact", columns: ["name", "size"], titleSpeed: false, extra: 1 })).toEqual({
    density: "compact",
    columns: ["name", "size"],
    titleSpeed: false,
  });
  expect(readSynced({ density: "huge", columns: [1], addCategory: "Filme" })).toEqual({ addCategory: "Filme" });
});

const base: SyncedSettings = { density: "comfortable", columns: ["name"], titleSpeed: true, addCategory: "" };

it("sends a change again that did not arrive, with the next change", async () => {
  let now = base;
  let online = false;
  const sent: Partial<SyncedSettings>[] = [];
  let unsaved: string[] = [];
  const save = createSaver(base, {
    current: () => now,
    store: async (settings) => {
      if (!online) throw new Error("offline");
      sent.push(settings);
    },
    mark: (keys) => {
      unsaved = keys;
    },
  });
  now = { ...now, density: "compact" };
  await save();
  expect(unsaved).toEqual(["density"]);

  online = true;
  now = { ...now, addCategory: "Filme" };
  await save();
  expect(sent).toEqual([{ density: "compact", addCategory: "Filme" }]);
  expect(unsaved).toEqual([]);
});

it("sends a change that was taken back while it was on its way", async () => {
  let now = base;
  const sent: Partial<SyncedSettings>[] = [];
  const save = createSaver(base, {
    current: () => now,
    store: async (settings) => {
      sent.push(settings);
      if (sent.length === 1) {
        now = base;
        void save();
      }
    },
    mark: () => undefined,
  });
  now = { ...now, density: "compact" };
  await save();
  await save();
  expect(sent).toEqual([{ density: "compact" }, { density: "comfortable" }]);
});

it("keeps an unsaved change over the old value in qBittorrent, and takes the rest from there", () => {
  const now: SyncedSettings = { ...base, density: "compact" };
  const stored = { density: "comfortable", titleSpeed: false } as const;
  expect(reconcile(stored, now, ["density"])).toEqual({
    apply: { titleSpeed: false },
    known: { ...base, density: "comfortable", titleSpeed: false },
  });
  // nothing unsaved: another device changed it
  expect(reconcile(stored, now, []).apply).toEqual(stored);
  // the first device brings what it has, if it has anything
  expect(reconcile({}, now, []).known).toEqual({});
});
