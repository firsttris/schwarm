import { MAX_ETA } from "@/lib/format";
import type { Category, MaindataResponse, PeerDelta, ServerState, Torrent } from "./schemas";

/**
 * The merged state of sync/maindata. qBittorrent sends a full update on the first
 * request (rid=0) and whenever it can no longer diff against the client's rid,
 * otherwise only changed fields (src/webui/api/synccontroller.cpp, maindataAction).
 */
export interface MaindataState {
  rid: number;
  torrents: Record<string, Torrent>;
  categories: Record<string, Category>;
  tags: string[];
  trackers: Record<string, string[]>;
  serverState: ServerState;
}

export const emptyMaindata: MaindataState = {
  rid: 0,
  torrents: {},
  categories: {},
  tags: [],
  trackers: {},
  serverState: {},
};

/**
 * What a torrent starts with, so a field that is missing or left out as unreadable is never
 * undefined. qBittorrent 5.0 and 5.1 do not send all of them (serialize_torrent.h).
 */
const blank: Omit<Torrent, "hash"> = {
  infohash_v1: "",
  infohash_v2: "",
  name: "",
  has_metadata: true,
  private: null,
  total_size: 0,
  magnet_uri: "",
  size: 0,
  progress: 0,
  dlspeed: 0,
  upspeed: 0,
  priority: 0,
  num_seeds: 0,
  num_complete: 0,
  num_leechs: 0,
  num_incomplete: 0,
  state: "unknown",
  eta: MAX_ETA,
  seq_dl: false,
  f_l_piece_prio: false,
  category: "",
  tags: "",
  super_seeding: false,
  force_start: false,
  save_path: "",
  download_path: "",
  content_path: "",
  root_path: "",
  added_on: -1,
  completion_on: -1,
  tracker: "",
  trackers_count: 0,
  dl_limit: 0,
  up_limit: 0,
  downloaded: 0,
  uploaded: 0,
  downloaded_session: 0,
  uploaded_session: 0,
  amount_left: 0,
  completed: 0,
  max_ratio: -1,
  max_seeding_time: -1,
  max_inactive_seeding_time: -1,
  ratio: 0,
  // -2: as in the settings (USE_GLOBAL_RATIO in sharelimits.h)
  ratio_limit: -2,
  popularity: 0,
  seeding_time_limit: -2,
  inactive_seeding_time_limit: -2,
  seen_complete: -1,
  auto_tmm: false,
  time_active: 0,
  seeding_time: 0,
  last_activity: -1,
  availability: -1,
  reannounce: 0,
  comment: "",
  created_by: "",
  creation_date: -1,
  piece_size: 0,
  pieces_num: 0,
  pieces_have: 0,
  total_wasted: 0,
  connections_count: 0,
  connections_limit: 0,
  share_limits_mode: "Default",
  share_limit_action: "Default",
  has_tracker_warning: false,
  has_tracker_error: false,
  has_other_announce_error: false,
};

/**
 * Applies one maindata response to the previous state. Unchanged torrents keep their
 * object identity, so rows that did not change do not re-render.
 */
export function mergeMaindata(prev: MaindataState | undefined, res: MaindataResponse): MaindataState {
  const base = !prev || res.full_update ? emptyMaindata : prev;

  let torrents = base.torrents;
  if (res.torrents || res.torrents_removed?.length) {
    torrents = { ...base.torrents };
    for (const [hash, delta] of Object.entries(res.torrents ?? {})) {
      torrents[hash] = { ...(torrents[hash] ?? blank), ...delta, hash } as Torrent;
    }
    for (const hash of res.torrents_removed ?? []) delete torrents[hash];
  }

  let categories = base.categories;
  if (res.categories || res.categories_removed?.length) {
    categories = { ...base.categories };
    for (const [name, delta] of Object.entries(res.categories ?? {})) {
      categories[name] = { savePath: "", ...categories[name], ...delta, name } as Category;
    }
    for (const name of res.categories_removed ?? []) delete categories[name];
  }

  let tags = base.tags;
  if (res.tags || res.tags_removed?.length) {
    const set = new Set(base.tags);
    for (const tag of res.tags ?? []) set.add(tag);
    for (const tag of res.tags_removed ?? []) set.delete(tag);
    tags = [...set].sort((a, b) => a.localeCompare(b));
  }

  let trackers = base.trackers;
  if (res.trackers || res.trackers_removed?.length) {
    trackers = { ...base.trackers, ...res.trackers };
    for (const url of res.trackers_removed ?? []) delete trackers[url];
  }

  const serverState = res.server_state ? { ...base.serverState, ...res.server_state } : base.serverState;

  return { rid: res.rid, torrents, categories, tags, trackers, serverState };
}

export interface Peer {
  key: string;
  client: string;
  connection: string;
  /** null while qBittorrent does not look up countries. */
  country: string | null;
  country_code: string | null;
  dl_speed: number;
  up_speed: number;
  downloaded: number;
  uploaded: number;
  flags: string;
  flags_desc: string;
  /** Missing for an I2P peer, which has i2p_dest instead (torrentPeersAction). */
  ip?: string;
  port?: number;
  i2p_dest?: string;
  progress: number;
  relevance: number;
}

export interface PeersState {
  rid: number;
  showFlags: boolean;
  peers: Record<string, Peer>;
}

/** "203.0.113.5:6881", "[2001:db8::1]:6881" (PeerAddress::parse needs the brackets) or an I2P address. */
export function peerAddress(p: Pick<Peer, "ip" | "port" | "i2p_dest">): string {
  if (!p.ip) return p.i2p_dest ?? "";
  return p.ip.includes(":") ? `[${p.ip}]:${p.port}` : `${p.ip}:${p.port}`;
}

let peersAskedFor: string | undefined;
/**
 * The rid to ask sync/torrentPeers with. qBittorrent remembers one answer per session, whichever
 * torrent it was for (m_lastPeersResponse in synccontroller.cpp), and counts from 1 for each: after
 * another torrent was asked for, a kept rid can hit that one's list, so start over with 0.
 */
export function nextPeersRid(hash: string, prev: PeersState | undefined): number {
  const rid = peersAskedFor === hash ? (prev?.rid ?? 0) : 0;
  peersAskedFor = hash;
  return rid;
}

/** Same idea for sync/torrentPeers, whose peers are keyed by "ip:port". */
export function mergePeers(
  prev: PeersState | undefined,
  res: {
    rid: number;
    full_update?: boolean;
    show_flags?: boolean;
    peers?: Record<string, PeerDelta>;
    peers_removed?: string[];
  },
): PeersState {
  const base = !prev || res.full_update ? { rid: 0, showFlags: false, peers: {} } : prev;
  const peers = { ...base.peers };
  for (const [key, delta] of Object.entries(res.peers ?? {})) {
    peers[key] = { ...peers[key], ...delta, key } as Peer;
  }
  for (const key of res.peers_removed ?? []) delete peers[key];
  return { rid: res.rid, showFlags: res.show_flags ?? base.showFlags, peers };
}
