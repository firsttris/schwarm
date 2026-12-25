import { addDialogStore } from "./add-dialog";

/** A file of Schwarm that could not be loaded: no connection, or gone since an update. */
export class LoadError extends Error {
  constructor(
    cause: unknown,
    /** Lets the next use load it again. */
    readonly renew: () => void,
  ) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = "LoadError";
  }
}

/** Also the pages, which the router loads: the browsers' words for a failed import(). */
export const isLoadError = (error: unknown) =>
  error instanceof LoadError ||
  (error instanceof Error &&
    /dynamically imported module|importing a module script failed|unable to preload/i.test(error.message));

/** The app's main file, whose name changes with every version. */
export const mainScript = (html: string) => /<script type="module"[^>]*\ssrc="([^"]+)"/.exec(html)?.[1];

/** Whether qBittorrent has another version of Schwarm by now than this page. */
export async function wasUpdated(): Promise<boolean> {
  try {
    const res = await fetch("./", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const now = res.ok ? mainScript(await res.text()) : undefined;
    const own = document.querySelector('script[type="module"][src]')?.getAttribute("src");
    return !!now && !!own && now !== own;
  } catch {
    return false;
  }
}

/** Set by the first change in a field, a switch or a selection; the login does not count. */
let edited = false;
export function watchEdits() {
  const mark = (event: Event) => {
    const target = event.target as Element | null;
    if (!target?.closest || target.closest("[data-login-layer]")) return;
    if (event.type === "click" && !target.closest("[role=switch], [role=checkbox], [role=radio], [role=option]"))
      return;
    edited = true;
  };
  for (const type of ["input", "change", "click"]) document.addEventListener(type, mark, true);
}

function nothingToLose() {
  const { files, links } = addDialogStore.get();
  return !edited && !files.length && !links;
}

/**
 * After an update the files of the version in this tab are gone. When nothing was typed yet, the
 * page takes the new one by itself. This can't go round in circles: the new page has the new main
 * file. Answers what happened, for the message.
 */
export async function reloadIfUpdated(error: unknown): Promise<"reloading" | "updated" | "failed" | "broken"> {
  if (!isLoadError(error)) return "broken";
  const free = nothingToLose();
  if (!(await wasUpdated())) return "failed";
  if (!free || !nothingToLose()) return "updated";
  location.reload();
  return "reloading";
}
