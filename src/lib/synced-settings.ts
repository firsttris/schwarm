import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/api/client";
import { defaultCategoryStore } from "./add-dialog";
import { useFeatures, webapiQuery } from "./features";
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
const same = (a: SyncedSettings, b: SyncedSettings) => Object.keys(changes(a, b)).length === 0;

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
      // the version first: an older qBittorrent has nothing to ask
      await queryClient.ensureQueryData(webapiQuery);
      const before = current();
      const stored = readSynced(await api.loadClientData(Object.keys(untouched)));
      if (stopped) return;
      let last: Partial<SyncedSettings> = current();
      let queue = Promise.resolve();
      const save = () => {
        const now = current();
        const next = changes(last, now);
        if (!Object.keys(next).length) return;
        last = now;
        // one after another, so the last change wins; a lost one stays in this browser
        queue = queue.then(() => api.storeClientData(next)).catch(() => undefined);
      };
      const empty = !stored || Object.keys(stored).length === 0;
      if (!empty && same(before, current())) {
        const { addCategory, ...ui } = stored;
        preferencesStore.set((p) => ({ ...p, ...ui }));
        if (addCategory !== undefined) defaultCategoryStore.set(addCategory);
        last = current();
      } else if (!empty) {
        // something was changed while loading
        last = before;
        save();
      } else if (!same(untouched, current())) {
        // the first device brings what it has
        last = {};
        save();
      }
      const subscriptions = [preferencesStore.subscribe(save), defaultCategoryStore.subscribe(save)];
      cleanup = () => {
        for (const unsubscribe of subscriptions) unsubscribe();
      };
    };
    void start().catch(() => undefined);
    return () => {
      stopped = true;
      cleanup?.();
    };
  }, [ready, supported, queryClient]);
}
