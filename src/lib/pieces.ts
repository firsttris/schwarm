/**
 * Squeezes one value per piece into at most `width` columns, each the average of its pieces
 * from 0 to 1, where 1 is the highest value of all (AvailabilityBar in qBittorrent's piecesbar.js).
 */
export function availabilityColumns(counts: number[], width: number): number[] {
  const max = highest(counts);
  const columns = Math.min(counts.length, Math.floor(width));
  if (!max || columns <= 0) return [];
  const per = counts.length / columns;
  return Array.from({ length: columns }, (_, c) => {
    const from = Math.floor(c * per);
    const part = counts.slice(from, Math.max(from + 1, Math.floor((c + 1) * per)));
    return part.reduce((sum, n) => sum + n, 0) / part.length / max;
  });
}

// not Math.max(...counts): a big torrent has more pieces than a call can take arguments
const highest = (counts: number[]) => counts.reduce((a, b) => Math.max(a, b), 0);

/** "0–38": the rarest and the most common piece. */
export function availabilityRange(counts: number[]): string {
  const max = highest(counts);
  const min = counts.reduce((a, b) => Math.min(a, b), max);
  return min === max ? String(max) : `${min}–${max}`;
}
