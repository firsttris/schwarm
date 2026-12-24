import { useEffect } from "react";
import { createMemoryStore } from "./store";

/** The quick search (`/` or Ctrl+K) and its button in the header. */
export const quickSearchStore = createMemoryStore({ open: false });
export const openQuickSearch = () => quickSearchStore.set({ open: true });

/** `/` outside of text fields and dialogs, Ctrl+K or ⌘K anywhere; not on the login page. */
export function useQuickSearchKeys(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      const k = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey);
      if ((!slash && !k) || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (slash && target?.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("[role=dialog][data-state=open], [role=alertdialog], [role=menu]")) return;
      event.preventDefault();
      openQuickSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
