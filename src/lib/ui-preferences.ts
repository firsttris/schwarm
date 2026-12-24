import { createStore } from "./store";

export type Density = "comfortable" | "compact";

export interface UiPreferences {
  density: Density;
  /** Column ids that are visible in the torrent table. */
  columns: string[];
  /** The speeds in the title of the browser tab. */
  titleSpeed: boolean;
  /** A message when a download has finished. */
  notifyFinished: boolean;
}

export const defaultColumns = ["name", "status", "progress", "speed", "eta", "ratio"];

export const preferencesStore = createStore<UiPreferences>("preferences", {
  density: "comfortable",
  columns: defaultColumns,
  titleSpeed: true,
  notifyFinished: false,
});

export const usePreferences = preferencesStore.use;

export const toggleColumn = (id: string, on: boolean) =>
  preferencesStore.set((p) => ({
    ...p,
    columns: on ? [...new Set([...p.columns, id])] : p.columns.filter((c) => c !== id),
  }));
