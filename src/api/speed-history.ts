import type { MaindataState } from "./maindata";

/** Download/upload speed history for the charts, the last five minutes. */
export interface SpeedSample {
  t: number;
  dl: number;
  up: number;
}
const HISTORY_MS = 5 * 60 * 1000;
let total: SpeedSample[] = [];
/**
 * Per torrent only the moments with traffic: of thousands of torrents most are idle, and a sample
 * for each of them with every poll adds up to a lot of memory.
 */
const busy = new Map<string, SpeedSample[]>();

export function recordSpeeds(
  { serverState, torrents }: Pick<MaindataState, "serverState" | "torrents">,
  t = Date.now(),
) {
  const recent = (list: SpeedSample[]) => {
    const start = list.findIndex((s) => s.t >= t - HISTORY_MS);
    return start === 0 ? list : start < 0 ? [] : list.slice(start);
  };
  total = recent([...total, { t, dl: serverState.dl_info_speed ?? 0, up: serverState.up_info_speed ?? 0 }]);
  for (const { hash, dlspeed: dl, upspeed: up } of Object.values(torrents)) {
    if (!dl && !up) continue;
    const list = busy.get(hash);
    if (list) list.push({ t, dl, up });
    else busy.set(hash, [{ t, dl, up }]);
  }
  for (const [hash, list] of busy) {
    const kept = torrents[hash] ? recent(list) : [];
    if (kept.length) busy.set(hash, kept);
    else busy.delete(hash);
  }
}

/** After a logout. */
export function clearSpeeds() {
  total = [];
  busy.clear();
}

/** Of one torrent or, without a hash, of all together. */
export function speedHistory(hash?: string): SpeedSample[] {
  if (hash === undefined) return total;
  const samples = new Map(busy.get(hash)?.map((s) => [s.t, s]));
  return total.map(({ t }) => samples.get(t) ?? { t, dl: 0, up: 0 });
}

/** How many samples are kept per torrent. */
export const keptSamples = (hash: string) => busy.get(hash)?.length ?? 0;
