import type { Category } from "@/api/schemas";

/** Characters that qBittorrent replaces in folder names (toValidFileName in src/base/utils/fs.cpp). */
const toFolderName = (name: string) => name.trim().replace(/[\\/:?"*<>|]+/g, " ");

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
export function categorySavePath(name: string, categories: Record<string, Category>, defaultPath: string): string {
  if (!name) return defaultPath;
  const own = categories[name]?.savePath ?? "";
  if (own) return isAbsolute(own) ? own : join(defaultPath, own);
  const cut = name.lastIndexOf("/");
  const parent = cut > 0 ? name.slice(0, cut) : "";
  return join(categorySavePath(parent, categories, defaultPath), toFolderName(name.slice(cut + 1)));
}
