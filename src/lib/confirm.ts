import { createMemoryStore } from "./store";

export interface Confirmation {
  title: string;
  text: string;
  /** The word on the button that does it. */
  action: string;
  onConfirm: () => void;
  /** A second way to go on that loses nothing. */
  other?: { action: string; onSelect: () => void };
}

/** One question for the whole app, shown by <ConfirmDialog />. The text stays for the closing animation. */
export const confirmStore = createMemoryStore<{ open: boolean; question?: Confirmation }>({ open: false });

/** Asks before something is deleted for good. */
export const confirm = (question: Confirmation) => confirmStore.set({ open: true, question });
