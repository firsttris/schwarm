import { openAddDialog } from "./add-dialog";

/**
 * Magnet links from the browser arrive as `#download=<link>`, the address the stock WebUI
 * registers too (registerMagnetHandler and handleDownloadParam in its scripts/client.js), so a
 * browser set up for one works with the other.
 */
const PREFIX = "#download=";

/** The link in the address, if there is one. */
export function linkFromHash(hash: string): string | undefined {
  if (!hash.startsWith(PREFIX)) return undefined;
  const raw = hash.slice(PREFIX.length);
  try {
    return decodeURIComponent(raw) || undefined;
  } catch {
    return raw;
  }
}

/** Before the router starts: takes the link out of the address and opens the add dialog with it. */
export function takeLinkFromAddress() {
  if (!location.hash.startsWith(PREFIX)) return;
  const link = linkFromHash(location.hash);
  history.replaceState(null, "", "#/torrents");
  if (link) openAddDialog({ links: link });
}

/** Browsers offer this only in a secure context (HTTPS, localhost). */
export const canOpenMagnets = () => window.isSecureContext && typeof navigator.registerProtocolHandler === "function";

export const registerMagnetLinks = () =>
  navigator.registerProtocolHandler("magnet", `${location.origin}${location.pathname}${PREFIX}%s`);
