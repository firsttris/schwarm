import type { Torrent } from "@/api/schemas";

export interface QueueMove {
  where: "top" | "bottom";
  hashes: string[];
}

/**
 * Dropping torrents on a place in the queue. qBittorrent has no "set position", but topPrio and
 * bottomPrio take several torrents and keep their order (topTorrentsQueuePos and
 * bottomTorrentsQueuePos in sessionimpl.cpp). So it is enough to put everything that belongs
 * above the drop, or below it, on top or at the bottom: two requests at most for any distance.
 *
 * `after`: below the target instead of above it.
 */
export function queueMoves(torrents: Torrent[], moving: string[], target: string, after: boolean): QueueMove[] {
  const order = torrents
    .filter((t) => t.priority > 0)
    .sort((a, b) => a.priority - b.priority)
    .map((t) => t.hash);
  const chosen = new Set(moving);
  const moved = order.filter((h) => chosen.has(h));
  const rest = order.filter((h) => !chosen.has(h));
  const cut = rest.indexOf(target) + (after ? 1 : 0);
  if (!moved.length || chosen.has(target) || !order.includes(target)) return [];
  const above = rest.slice(0, cut);
  const below = rest.slice(cut);
  const place = new Map(order.map((h, i) => [h, i]));
  const inOrder = (list: string[]) => list.every((h, i) => i === 0 || place.get(list[i - 1]!)! < place.get(h)!);
  const upper = [...above, ...moved];
  const lower = [...moved, ...below];
  if (inOrder([...upper, ...below])) return [];
  if (inOrder(upper)) return [{ where: "top", hashes: upper }];
  if (inOrder(lower)) return [{ where: "bottom", hashes: lower }];
  return [
    { where: "top", hashes: above },
    { where: "bottom", hashes: below },
  ];
}
