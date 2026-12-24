import type { Torrent } from "@/api/schemas";

/**
 * The torrents that finished since the last look. The completion date is set once, so checking
 * an old torrent again does not count, and neither does one added with its files already there.
 * `seen` maps each hash to "was finished" and is updated.
 */
export function newlyFinished(torrents: Iterable<Torrent>, seen: Map<string, boolean>): Torrent[] {
  const out: Torrent[] = [];
  const present = new Set<string>();
  for (const t of torrents) {
    present.add(t.hash);
    const finished = t.completion_on > 0;
    if (finished && seen.get(t.hash) === false) out.push(t);
    seen.set(t.hash, finished);
  }
  for (const hash of seen.keys()) if (!present.has(hash)) seen.delete(hash);
  return out;
}
