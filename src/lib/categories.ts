import type { Category } from "@/api/schemas";

/** What an older qBittorrent does differently (sessionimpl.cpp and fs.cpp at release-5.0.0 … 5.2.0). */
export interface FolderRules {
  /** Off until 5.2 unless chosen: then the folder has the whole name, "Filme/4K". */
  subcategories?: boolean;
  /** Before 5.3 signs like ":" and "?" are replaced everywhere (false), since then only on Windows. */
  anySign?: boolean;
}

const isWindows = (path: string) => /^([A-Za-z]:|\\\\)/.test(path);

/** The name of a folder in qBittorrent 5.3 (toValidFileName in src/base/utils/fs.cpp). */
function toFolderName(name: string, windows: boolean): string {
  let out = "";
  for (const c of name.trim()) {
    if (c >= " " && c !== "\x7f" && !(windows && '\\<>:"|?*'.includes(c))) out += c;
    else if (!out.endsWith(" ")) out += " ";
  }
  return (windows ? out.replace(/[. ]+$/, "") : out).trim();
}

/** The same before 5.3 (toValidPath). */
const toOldFolderName = (name: string) => name.replace(/[:?"*<>|]+/g, " ");

const isAbsolute = (path: string) => /^([\\/]|[A-Za-z]:[\\/])/.test(path);

function join(base: string, path: string): string {
  const sep = base.includes("\\") && !base.includes("/") ? "\\" : "/";
  return `${base.replace(/[\\/]+$/, "")}${sep}${path}`;
}

/**
 * Where the torrents of a category go, like SessionImpl::categorySavePath in
 * src/base/bittorrent/sessionimpl.cpp: its own folder; a relative one below the default folder;
 * without one, a folder named after the category inside the folder of its parent.
 */
export function categorySavePath(
  name: string,
  categories: Record<string, Category>,
  defaultPath: string,
  rules: FolderRules = {},
): string {
  const { subcategories = true, anySign = true } = rules;
  if (!name) return defaultPath;
  const own = categories[name]?.savePath ?? "";
  if (own) return isAbsolute(own) ? own : join(defaultPath, own);
  const cut = subcategories ? name.lastIndexOf("/") : -1;
  const parent = cut > 0 ? name.slice(0, cut) : "";
  const last = name.slice(cut + 1);
  const folder = anySign ? toFolderName(last, isWindows(defaultPath)) : toOldFolderName(last);
  return join(categorySavePath(parent, categories, defaultPath, rules), folder);
}
