import { createStore } from "./store";

export type Density = "comfortable" | "compact";

export interface UiPreferences {
  density: Density;
  /** Column ids that are visible in the torrent table. */
  columns: string[];
}

export const defaultColumns = ["name", "status", "progress", "speed", "eta", "ratio"];

export const preferencesStore = createStore<UiPreferences>("preferences", {
  density: "comfortable",
  columns: defaultColumns,
});

export const usePreferences = preferencesStore.use;
