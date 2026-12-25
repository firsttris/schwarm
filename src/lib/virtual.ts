import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

/**
 * The rows a virtual list renders, plus one that must not go away while it is out of sight
 * (it has the focus or an open menu) and its neighbours, so Tab goes on from there.
 * `index` is -1 when there is none.
 */
export function rangeWith(range: Range, index: number): number[] {
  const rows = defaultRangeExtractor(range);
  if (index < 0 || index >= range.count) return rows;
  const kept = [index - 1, index, index + 1].filter((i) => i >= 0 && i < range.count);
  return [...new Set([...rows, ...kept])].sort((a, b) => a - b);
}
