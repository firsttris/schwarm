import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/api/client";
import { defaultCategoryStore } from "./add-dialog";
import { useFeatures, webapiQuery } from "./features";
import { createStore } from "./store";
import { defaultColumns, preferencesStore, type UiPreferences } from "./ui-preferences";

/** What is the same on every device. Notifications, theme and language belong to the browser. */
export interface SyncedSettings {
  density: UiPreferences["density"];
  columns: string[];
  titleSpeed: boolean;
  addCategory: string;
}

/** Reads what clientdata/load answered; anything unexpected is left out. */
export function readSynced(value: unknown): Partial<SyncedSettings> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  const out: Partial<SyncedSettings> = {};
  if (v.density === "comfortable" || v.density === "compact") out.density = v.density;
  if (Array.isArray(v.columns) && v.columns.every((c) => typeof c === "string")) out.columns = v.columns;
  if (typeof v.titleSpeed === "boolean") out.titleSpeed = v.titleSpeed;
  if (typeof v.addCategory === "string") out.addCategory = v.addCategory;
  return out;
}

function current(): SyncedSettings {
  const { density, columns, titleSpeed } = preferencesStore.get();
  return { density, columns, titleSpeed, addCategory: defaultCategoryStore.get() };
}

const untouched: SyncedSettings = {
  density: "comfortable",
  columns: defaultColumns,
  titleSpeed: true,
  addCategory: "",
};

/** Only what changed is stored, so an old copy here does not undo what another device changed. */
function changes(before: Partial<SyncedSettings>, now: SyncedSettings): Partial<SyncedSettings> {
  const differs = ([key, value]: [string, unknown]) =>
    JSON.stringify(value) !== JSON.stringify(before[key as keyof SyncedSettings]);
  return Object.fromEntries(Object.entries(now).filter(differs));
}
const keysOf = (settings: Partial<SyncedSettings>) => Object.keys(settings) as (keyof SyncedSettings)[];

function pick(from: Partial<SyncedSettings>, take: (key: keyof SyncedSettings) => boolean): Partial<SyncedSettings> {
  return Object.fromEntries(Object.entries(from).filter(([key]) => take(key as keyof SyncedSettings)));
}

/**
 * What to do with qBittorrent's copy when the page opens: `apply` here what other devices changed,
 * except for `unsaved`, which was changed here and has not arrived there yet; `known` is what
 * qBittorrent has. The first device (nothing stored) brings what it has.
 */
export function reconcile(
  stored: Partial<SyncedSettings> | undefined,
  now: SyncedSettings,
  unsaved: string[],
): { apply: Partial<SyncedSettings>; known: Partial<SyncedSettings> } {
  if (!stored || !keysOf(stored).length) {
    return { apply: {}, known: keysOf(changes(untouched, now)).length ? {} : now };
  }
  const waiting = new Set(unsaved);
  return {
    apply: pick(stored, (key) => !waiting.has(key)),
    // a setting that qBittorrent does not know yet is sent only once it is changed
    known: { ...pick(now, (key) => !waiting.has(key)), ...stored },
  };
}

/**
 * Sends changed settings one request after another. What did not arrive counts as unsaved until it
 * does: `mark` gets the keys, so they are sent with the next change or on the next visit.
 */
export function createSaver(
  known: Partial<SyncedSettings>,
  io: {
    current: () => SyncedSettings;
    store: (settings: Partial<SyncedSettings>) => Promise<unknown>;
    mark: (keys: string[]) => void;
  },
) {
  let saved = known;
  let queue = Promise.resolve();
  const mark = () => io.mark(keysOf(changes(saved, io.current())));
  const send = async () => {
    const next = changes(saved, io.current());
    if (!keysOf(next).length) return;
    try {
      await io.store(next);
      saved = { ...saved, ...next };
    } catch {
      // it may or may not have arrived, so qBittorrent's value is unknown now
      saved = pick(saved, (key) => !(key in next));
    }
    mark();
  };
  return () => {
    mark();
    queue = queue.then(send);
    return queue;
  };
}

/** Changed here, but not in qBittorrent yet; kept in the browser for the next visit. */
const unsavedStore = createStore("unsaved-settings", { keys: [] as string[] });
const mark = (keys: string[]) => {
  if (keys.join() !== unsavedStore.get().keys.join()) unsavedStore.set({ keys });
};

/**
 * Keeps Schwarm's settings in qBittorrent's store for WebUIs (clientdata/load and store,
 * clientdatacontroller.cpp), so every device has them. The browser keeps its copy: it is there
 * at once on the next visit, and all there is with a qBittorrent before 5.2.
 */
export function useSyncedSettings(ready: boolean) {
  const queryClient = useQueryClient();
  const supported = useFeatures()("clientData");
  useEffect(() => {
    if (!ready || !supported) return;
    let stopped = false;
    let cleanup: (() => void) | undefined;
    const start = async () => {
      const before = current();
      const earlier = unsavedStore.get().keys;
      let save = async () => mark([...new Set([...earlier, ...keysOf(changes(before, current()))])]);
      const onChange = () => void save();
      const subscriptions = [preferencesStore.subscribe(onChange), defaultCategoryStore.subscribe(onChange)];
      cleanup = () => {
        for (const unsubscribe of subscriptions) unsubscribe();
      };
      // the version first: an older qBittorrent has nothing to ask
      await queryClient.ensureQueryData(webapiQuery);
      const stored = readSynced(await api.loadClientData(Object.keys(untouched)));
      if (stopped) return;
      const { apply, known } = reconcile(stored, current(), unsavedStore.get().keys);
      save = createSaver(known, { current, store: api.storeClientData, mark });
      const { addCategory, ...ui } = apply;
      if (Object.keys(ui).length) preferencesStore.set((p) => ({ ...p, ...ui }));
      if (addCategory !== undefined) defaultCategoryStore.set(addCategory);
      await save();
    };
    void start().catch(() => undefined);
    return () => {
      stopped = true;
      cleanup?.();
    };
  }, [ready, supported, queryClient]);
}
