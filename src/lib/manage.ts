import { createMemoryStore } from "./store";

/** Opened from the sidebar ("Kategorien" / "Tags") and the app menu. */
export const manageStore = createMemoryStore<{
  open: boolean;
  tab: "categories" | "tags";
  /** The category to edit right away. */
  edit?: string;
}>({ open: false, tab: "categories" });
export const openManage = (tab: "categories" | "tags", edit?: string) => manageStore.set({ open: true, tab, edit });
