import type { SortingState } from "@tanstack/react-table";
import type { TorrentsSearch } from "@/routes/torrents";
import { createMemoryStore, createStore } from "./store";
import type { TextFilter } from "./torrents";

/** The sorting of the torrent list stays in the browser. */
export const sortingStore = createStore<{ sorting: SortingState }>("sorting", { sorting: [] });

/**
 * The filters of the list survive a visit to another page, but not a reload: a list that starts
 * filtered by something typed days ago would look as if torrents were missing.
 */
export const filterStore = createMemoryStore<{ text: TextFilter; status: string[]; category: string[] }>({
  text: { text: "", field: "name", regex: false },
  status: [],
  category: [],
});

/** The sidebar filters of the last visit, for the way back from another page on the phone. */
export const lastSearchStore = createMemoryStore<TorrentsSearch>({});
