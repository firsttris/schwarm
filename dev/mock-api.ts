import { categorySavePath } from "../src/lib/categories";
import { matchRule } from "../src/lib/rss-match";
import { fixtureCategories, fixtureTags, type MockCategory, type MockTorrent, makeFixtures, units } from "./fixtures";
import { makePreferences } from "./preferences-fixture";
import { type MockFeed, type MockFolder, makeRssRules, makeRssTree } from "./rss-fixtures";
import { type MockPlugin, type MockResult, makePlugins, searchCorpus } from "./search-fixtures";
import {
  creatorStatus,
  type MockCookie,
  type MockCreatorTask,
  type MockLogMessage,
  type MockLogPeer,
  makeCookies,
  makeLog,
  makePeerLog,
} from "./system-fixtures";

/**
 * A small stand-in for qBittorrent's WebUI API v2, for development and the E2E tests.
 * It follows the behaviour of qBittorrent 5.3.0 where the UI depends on it:
 * - without a session every API call but auth/login answers 403 (webapplication.cpp,
 *   processAPIRequest); a wrong login answers 401, too many of them 403 (authcontroller.cpp);
 * - a POST from another origin answers 401 (isCrossSiteRequest), a GET to a POST-only action 405;
 * - sync/maindata keeps one state per session, the last one the client has confirmed with its rid,
 *   and sends what changed since then, plus *_removed lists; any other rid gets a full update
 *   (synccontroller.cpp). Tabs of one browser share the session;
 * - POST parameters as form data, lists joined with "|" (torrentscontroller.cpp).
 */

export interface MockOptions {
  /** Require a login (admin / adminadmin). */
  auth?: boolean;
  /** Stop the simulated transfer, for repeatable tests and screenshots. */
  frozen?: boolean;
  /** "Now" in unix seconds, for repeatable dates. */
  now?: number;
  /** Behave like a qBittorrent without Python: search/start answers 409. */
  noPython?: boolean;
  /** Behave like an older qBittorrent, by its WebAPI version (2.11.2 is 5.0, 2.15.1 is 5.2). */
  webapi?: string;
}

/** What came later than 5.0, by WebAPI version (the controllers at release-5.0.0 … 5.3.0). */
const endpointSince: Record<string, string> = {
  "app/cookies": "2.11.4",
  "app/setCookies": "2.11.4",
  "torrents/addWebSeeds": "2.11.4",
  "torrents/editWebSeed": "2.11.4",
  "torrents/removeWebSeeds": "2.11.4",
  "torrents/fetchMetadata": "2.11.9",
  "torrents/parseMetadata": "2.11.9",
  "torrents/saveMetadata": "2.11.9",
  "torrents/setComment": "2.12.1",
  "clientdata/load": "2.13.1",
  "clientdata/store": "2.13.1",
  "app/rotateAPIKey": "2.14.1",
  "app/deleteAPIKey": "2.14.1",
  "rss/setFeedRefreshInterval": "2.15.1",
  "app/processInfo": "2.15.1",
  "torrents/pieceAvailability": "2.15.1",
  "app/getFreeSpaceAtPath": "2.15.2",
  "torrents/downloadFile": "2.16.0",
  "transfer/pauseSession": "2.16.2",
  "transfer/resumeSession": "2.16.2",
};
/** Actions that take only POST; GET is answered with 405 (m_allowedMethod in webapplication.h at 5.3.0). */
const postOnly = new Set(
  Object.entries({
    app: "deleteAPIKey rotateAPIKey sendTestEmail setCookies setPreferences shutdown",
    auth: "login logout",
    clientdata: "store",
    rss: "addFeed addFolder cloneRule importRules markAsRead moveItem refreshItem removeItem removeRule renameRule setFeedRefreshInterval setFeedURL setRule",
    search: "delete downloadTorrent enablePlugin installPlugin start stop uninstallPlugin updatePlugins",
    torrentcreator: "addTask deleteTask",
    torrents:
      "add addPeers addTags addTrackers addWebSeeds bottomPrio createCategory createTags decreasePrio delete deleteTags editCategory editTracker editWebSeed fetchMetadata filePrio increasePrio parseMetadata reannounce recheck removeCategories removeTags removeTrackers removeWebSeeds rename renameFile renameFolder setAutoManagement setCategory setComment setDownloadLimit setDownloadPath setForceStart setLocation setSavePath setShareLimits setSSLParameters setSuperSeeding setTags setUploadLimit start stop toggleFirstLastPiecePrio toggleSequentialDownload topPrio",
    transfer:
      "banPeers pauseSession resumeSession setDownloadLimit setSpeedLimits setSpeedLimitsMode setUploadLimit toggleSpeedLimitsMode",
  }).flatMap(([scope, actions]) => actions.split(" ").map((action) => `${scope}/${action}`)),
);
const notIn50 = [
  "connections_count",
  "connections_limit",
  "created_by",
  "creation_date",
  "piece_size",
  "pieces_have",
  "pieces_num",
  "share_limit_action",
  "share_limits_mode",
  "total_wasted",
  "has_tracker_warning",
  "has_tracker_error",
  "has_other_announce_error",
];
const older = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true }) < 0;

type Json = Record<string, unknown>;

/** Logger::getMessages and getPeers (src/base/logger.cpp): by count, so a too high id gives nothing. */
function logAfter<T>(list: T[], lastKnownId: string | null): T[] {
  const last = Number.parseInt(lastKnownId ?? "", 10);
  const diff = list.length - last - 1;
  if (Number.isNaN(last) || last === -1 || diff >= list.length) return list;
  return diff <= 0 ? [] : list.slice(-diff);
}

/** Like QUrl::fromPercentEncoding: what is no escape stays as it is. */
const percentDecoded = (value: string) =>
  value.replace(/(?:%[\da-f]{2})+/gi, (escapes) =>
    new TextDecoder().decode(Uint8Array.from(escapes.slice(1).split("%"), (hex) => Number.parseInt(hex, 16))),
  );

/**
 * Decoded once more and parsed strictly, kept as QUrl::toString() gives it (spaces unescaped);
 * undefined is a 400 (validateWebSeedUrl in torrentscontroller.cpp). */
function webSeedUrl(param: string): string | undefined {
  const url = percentDecoded(param);
  return /^(https?|ftp):\/\/[^\s"<>\\^`{|}]+$/i.test(url) && !/%(?![\da-f]{2})/i.test(url)
    ? url.replaceAll("%20", " ")
    : undefined;
}

/** The IP of "ip:port" or "[ip]:port", else undefined (src/base/bittorrent/peeraddress.cpp). */
function parsePeer(address: string): string | undefined {
  const [, v6, v4, port] = /^(?:\[([\da-f:.]+)\]|([\d.]+)):(\d+)$/i.exec(address) ?? [];
  return Number(port) > 0 && Number(port) < 65536 ? (v6 ?? v4) : undefined;
}

const MAX_ETA = 8640000;
const SID = "mock-session";
/** web_ui_max_auth_fail_count, 5 unless changed. */
const MAX_FAILED_LOGINS = 5;

export function createMockApi(initial: MockOptions = {}) {
  let options: Required<MockOptions>;
  let torrents: MockTorrent[];
  let categories: Record<string, MockCategory>;
  let tags: string[];
  /** One answer per session, whichever torrent it was for (generateSyncData in synccontroller.cpp). */
  let lastPeers: { rid: number; peers: Json };
  let acceptedPeers: { rid: number; peers: Json };
  /** Per session: the last answer, and the one the client is known to have (m_maindataSyncBuf). */
  let sync: { sentId: number; sent: Json; acceptedId: number; accepted: Json };
  let failedLogins: number;
  let sessions: Set<string>;
  let addCounter: number;
  let altSpeed: boolean;
  let sessionPaused: boolean;
  let prefs: ReturnType<typeof makePreferences>;
  /** Fields qBittorrent does not let the API change (appcontroller.cpp, setPreferencesAction). */
  const readOnlyPrefs = new Set(["add_trackers_url_list", "current_interface_name", "web_ui_api_key"]);
  let metadataRequests: Map<string, number>;
  let plugins: MockPlugin[];
  let searches: Map<number, { pattern: string; results: MockResult[]; polls: number; stopped: boolean }>;
  let searchCounter: number;
  let rssTree: MockFolder;
  let rssRules: Record<string, Record<string, unknown>>;
  let logMessages: MockLogMessage[];
  let peerLog: MockLogPeer[];
  let cookies: MockCookie[];
  let creatorTasks: MockCreatorTask[];
  let creatorCounter: number;
  let clientData: Json;

  function reset(next: MockOptions = {}) {
    options = {
      auth: next.auth ?? initial.auth ?? false,
      frozen: next.frozen ?? initial.frozen ?? false,
      now: next.now ?? initial.now ?? Math.floor(Date.now() / 1000),
      noPython: next.noPython ?? initial.noPython ?? false,
      webapi: next.webapi ?? initial.webapi ?? "2.16.2",
    };
    torrents = makeFixtures();
    categories = structuredClone(fixtureCategories);
    tags = [...fixtureTags];
    lastPeers = { rid: 0, peers: {} };
    acceptedPeers = { rid: 0, peers: {} };
    sync = { sentId: 0, sent: {}, acceptedId: 0, accepted: {} };
    failedLogins = 0;
    sessions = new Set();
    addCounter = 0;
    altSpeed = false;
    sessionPaused = false;
    prefs = makePreferences();
    metadataRequests = new Map();
    plugins = makePlugins();
    searches = new Map();
    searchCounter = 0;
    rssTree = makeRssTree();
    rssRules = makeRssRules(options.now);
    logMessages = makeLog(options.now);
    peerLog = makePeerLog(options.now);
    cookies = makeCookies(options.now);
    creatorTasks = [];
    creatorCounter = 0;
    clientData = {};
    if (older(options.webapi, "2.16.0")) delete prefs.torrent_files_backup_enabled;
  }
  reset();

  const now = () => (options.frozen ? options.now : Math.floor(Date.now() / 1000));

  function find(hash: string | null): MockTorrent | undefined {
    return torrents.find((t) => t.hash === hash);
  }

  function selected(hashes: string | null): MockTorrent[] {
    if (!hashes) return [];
    if (hashes === "all") return torrents;
    const set = new Set(hashes.split("|"));
    return torrents.filter((t) => set.has(t.hash));
  }

  function queue(): MockTorrent[] {
    return torrents.filter((t) => t.progress < 1);
  }

  /** Moves the given torrents in the queue, keeping finished torrents where they are. */
  function moveInQueue(list: MockTorrent[], where: string) {
    const order = queue();
    const set = new Set(list);
    let next = [...order];
    if (where === "top") next = [...order.filter((t) => set.has(t)), ...order.filter((t) => !set.has(t))];
    else if (where === "bottom") next = [...order.filter((t) => !set.has(t)), ...order.filter((t) => set.has(t))];
    else if (where === "up") {
      for (let i = 1; i < next.length; i++) {
        if (set.has(next[i]!) && !set.has(next[i - 1]!)) [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
      }
    } else {
      for (let i = next.length - 2; i >= 0; i--) {
        if (set.has(next[i]!) && !set.has(next[i + 1]!)) [next[i + 1], next[i]] = [next[i]!, next[i + 1]!];
      }
    }
    let k = 0;
    torrents = torrents.map((t) => (t.progress < 1 ? next[k++]! : t));
  }

  /** The options of torrents/createCategory and editCategory, as maindata sends them back. */
  function categoryOptions(p: URLSearchParams): Json {
    const out: Json = {};
    const set = (param: string, key: string, value: (v: string) => unknown) => {
      const v = p.get(param);
      if (v !== null) out[key] = value(v);
    };
    set("savePath", "savePath", String);
    set("downloadPathEnabled", "download_path", (v) =>
      v === "" ? null : v === "true" ? (p.get("downloadPath") ?? "") : false,
    );
    set("ratioLimit", "ratio_limit", Number);
    set("seedingTimeLimit", "seeding_time_limit", Number);
    set("inactiveSeedingTimeLimit", "inactive_seeding_time_limit", Number);
    set("shareLimitAction", "share_limit_action", String);
    set("shareLimitsMode", "share_limits_mode", String);
    return out;
  }

  function wanted(t: MockTorrent): number {
    return t.files.reduce((sum, f) => sum + (f.priority > 0 ? f.size : 0), 0);
  }

  function serialize(t: MockTorrent): Json {
    const size = wanted(t) || t.size;
    const completed = Math.round(size * t.progress);
    const left = size - completed;
    const downloaded = completed;
    const isStopped = t.state.startsWith("stopped");
    const isDl = t.state.includes("DL") || t.state === "downloading";
    const eta = isDl && t.dlspeed > 0 ? Math.round(left / t.dlspeed) : MAX_ETA;
    const addedOn = options.now - t.added_ago;
    const firstTracker = t.trackers.find((tr) => tr.status === 2);
    const pieces = Math.ceil(t.size / t.piece_size);
    return {
      infohash_v1: t.hash,
      infohash_v2: "",
      name: t.name,
      has_metadata: true,
      created_by: t.created_by,
      creation_date: addedOn - 86400,
      private: t.private ?? false,
      total_size: t.size,
      pieces_num: pieces,
      piece_size: t.piece_size,
      magnet_uri: `magnet:?xt=urn:btih:${t.hash}&dn=${encodeURIComponent(t.name)}`,
      size,
      progress: t.progress,
      total_wasted: 0,
      pieces_have: Math.floor(pieces * t.progress),
      dlspeed: isStopped ? 0 : t.dlspeed,
      upspeed: isStopped ? 0 : t.upspeed,
      // qBittorrent queues the unfinished torrents; finished ones have no position (0)
      priority: queue().indexOf(t) + 1,
      num_seeds: t.num_seeds,
      num_complete: t.num_complete,
      num_leechs: t.num_leechs,
      num_incomplete: t.num_incomplete,
      state: t.state,
      eta,
      seq_dl: t.seq_dl ?? false,
      f_l_piece_prio: t.f_l_piece_prio ?? false,
      category: t.category,
      tags: t.tags.join(", "),
      super_seeding: t.super_seeding ?? false,
      force_start: t.force_start ?? false,
      save_path: t.save_path,
      download_path: "",
      content_path: t.files.length === 1 ? `${t.save_path}/${t.files[0]?.name}` : `${t.save_path}/${t.name}`,
      root_path: t.files.length === 1 ? "" : `${t.save_path}/${t.name}`,
      added_on: addedOn,
      completion_on: t.progress >= 1 ? addedOn + 3600 : -1,
      tracker: firstTracker?.url ?? "",
      trackers_count: t.trackers.length,
      dl_limit: t.dl_limit ?? 0,
      up_limit: t.up_limit ?? 0,
      downloaded,
      uploaded: Math.round(downloaded * t.ratio),
      downloaded_session: downloaded,
      uploaded_session: Math.round(downloaded * t.ratio),
      amount_left: left,
      completed,
      connections_count: t.peers.length || t.num_seeds + t.num_leechs,
      connections_limit: 100,
      max_ratio: -1,
      max_seeding_time: -1,
      max_inactive_seeding_time: -1,
      ratio: t.ratio,
      ratio_limit: t.share?.ratioLimit ?? -2,
      popularity: 0.1,
      seeding_time_limit: t.share?.seedingTimeLimit ?? -2,
      inactive_seeding_time_limit: t.share?.inactiveSeedingTimeLimit ?? -2,
      share_limits_mode: t.share?.shareLimitsMode ?? "Default",
      share_limit_action: t.share?.shareLimitAction ?? "Default",
      seen_complete: options.now - 60,
      auto_tmm: t.auto_tmm ?? false,
      time_active: t.time_active,
      seeding_time: t.progress >= 1 ? Math.max(0, t.time_active - 3600) : 0,
      last_activity: options.now - (t.dlspeed + t.upspeed > 0 ? 0 : 1800),
      availability: isDl ? Math.round((t.num_seeds / 2.21) * 10) / 10 : -1,
      reannounce: firstTracker?.next_in ?? 0,
      comment: t.comment,
      has_tracker_warning: false,
      has_tracker_error: t.trackers.some((tr) => tr.status === 4),
      has_other_announce_error: false,
    };
  }

  function fullState(): Json {
    const torrentMap: Json = {};
    const trackerMap: Record<string, string[]> = {};
    for (const t of torrents) {
      const json = serialize(t);
      if (older(options.webapi, "2.11.7")) for (const key of notIn50) delete json[key];
      torrentMap[t.hash] = json;
      for (const tr of t.trackers) {
        trackerMap[tr.url] = [...(trackerMap[tr.url] ?? []), t.hash];
      }
    }
    const dl = torrents.reduce((s, t) => s + (t.state.startsWith("stopped") ? 0 : t.dlspeed), 0);
    const up = torrents.reduce((s, t) => s + (t.state.startsWith("stopped") ? 0 : t.upspeed), 0);
    return {
      torrents: torrentMap,
      categories: structuredClone(categories),
      tags: [...tags],
      trackers: trackerMap,
      server_state: {
        connection_status: "connected",
        dht_nodes: 381,
        dl_info_data: 48.2 * units.GB,
        dl_info_speed: dl,
        dl_rate_limit: Number(altSpeed ? prefs.alt_dl_limit : prefs.dl_limit),
        up_info_data: 12.7 * units.GB,
        up_info_speed: up,
        up_rate_limit: Number(altSpeed ? prefs.alt_up_limit : prefs.up_limit),
        last_external_address_v4: "193.29.106.24",
        last_external_address_v6: "",
        free_space_on_disk: 412 * units.GB,
        queueing: true,
        // optional and off by default until 5.2 (WebAPI 2.15.0), then always on
        ...(older(options.webapi, "2.15.0") ? { use_subcategories: false } : {}),
        refresh_interval: 1500,
        use_alt_speed_limits: altSpeed,
        session_state: sessionPaused,
        alltime_dl: 2.81e12,
        alltime_ul: 3.96e12,
        global_ratio: "1.41",
        total_peer_connections: 87,
        total_wasted_session: 23.4 * units.MB,
        read_cache_hits: "0",
        read_cache_overload: "0",
        write_cache_overload: "1.15",
        total_buffers_size: 64 * units.MB,
        queued_io_jobs: 3,
        average_time_queue: 12,
        total_queued_size: 1.2 * units.MB,
        queued_tracker_announces: 2,
      },
    };
  }

  function diffMap(prev: Json, next: Json): Json {
    const out: Json = {};
    for (const [key, value] of Object.entries(next)) {
      if (JSON.stringify(prev[key]) !== JSON.stringify(value)) out[key] = value;
    }
    return out;
  }

  function maindata(rid: number): Json {
    const state = fullState();
    if (rid > 0 && sync.sentId === rid) {
      sync.acceptedId = rid;
      sync.accepted = sync.sent;
    }
    const prev = rid > 0 && sync.sentId > 0 && sync.acceptedId === rid ? sync.accepted : undefined;
    const id = (sync.sentId % 1000000) + 1;
    sync.sentId = id;
    sync.sent = state;
    if (!prev) {
      // a full answer fills the buffer of changes, so the confirmed rid would get everything again
      sync.accepted = { torrents: {}, categories: {}, tags: [], trackers: {}, server_state: {} };
      return { rid: id, full_update: true, ...state };
    }

    const out: Json = { rid: id };
    const prevTorrents = prev.torrents as Record<string, Json>;
    const nextTorrents = state.torrents as Record<string, Json>;
    const changed: Json = {};
    for (const [hash, t] of Object.entries(nextTorrents)) {
      const before = prevTorrents[hash];
      const d = before ? diffMap(before, t) : t;
      if (Object.keys(d).length) changed[hash] = d;
    }
    if (Object.keys(changed).length) out.torrents = changed;
    const removed = Object.keys(prevTorrents).filter((h) => !nextTorrents[h]);
    if (removed.length) out.torrents_removed = removed;

    const cats = diffMap(prev.categories as Json, state.categories as Json);
    if (Object.keys(cats).length) out.categories = cats;
    const catsRemoved = Object.keys(prev.categories as Json).filter((c) => !(c in (state.categories as Json)));
    if (catsRemoved.length) out.categories_removed = catsRemoved;

    const prevTags = prev.tags as string[];
    const nextTags = state.tags as string[];
    const addedTags = nextTags.filter((t) => !prevTags.includes(t));
    const removedTags = prevTags.filter((t) => !nextTags.includes(t));
    if (addedTags.length) out.tags = addedTags;
    if (removedTags.length) out.tags_removed = removedTags;

    const trackers = diffMap(prev.trackers as Json, state.trackers as Json);
    if (Object.keys(trackers).length) out.trackers = trackers;
    const trRemoved = Object.keys(prev.trackers as Json).filter((u) => !(u in (state.trackers as Json)));
    if (trRemoved.length) out.trackers_removed = trRemoved;

    const server = diffMap(prev.server_state as Json, state.server_state as Json);
    if (Object.keys(server).length) out.server_state = server;
    return out;
  }

  /** One second of simulated transfer. */
  function tick() {
    if (options.frozen) return;
    for (const t of torrents) {
      if (t.state.startsWith("stopped") || t.state === "error") continue;
      const jitter = 0.85 + Math.random() * 0.3;
      if (t.dlspeed > 0) {
        t.dlspeed = Math.max(64 * units.KB, t.dlspeed * jitter);
        const size = wanted(t) || t.size;
        t.progress = Math.min(1, t.progress + t.dlspeed / size);
        for (const f of t.files) if (f.priority > 0) f.progress = Math.min(1, f.progress + t.dlspeed / size);
        if (t.progress >= 1) {
          t.state = "uploading";
          t.dlspeed = 0;
        }
      }
      if (t.upspeed > 0) t.upspeed = Math.max(8 * units.KB, t.upspeed * jitter);
      t.time_active += 1;
    }
  }

  function trackersOf(t: MockTorrent): Json[] {
    const n = now();
    const sticky = ["DHT", "PeX", "LSD"].map((name, i) => ({
      url: `** [${name}] **`,
      tier: -1,
      msg: t.private ? "This torrent is private" : "",
      status: t.private ? 0 : 2,
      num_peers: 0,
      num_downloaded: 0,
      num_seeds: [38, 12, 0][i],
      num_leeches: [9, 3, 0][i],
    }));
    const real = t.trackers.map((tr) => ({
      url: tr.url,
      tier: tr.tier,
      updating: false,
      status: tr.status,
      msg: tr.msg,
      num_peers: tr.num_peers,
      num_seeds: tr.num_seeds,
      num_leeches: tr.num_leeches,
      num_downloaded: tr.num_downloaded,
      next_announce: n + tr.next_in,
      min_announce: n + 60,
      endpoints: [],
    }));
    return [...sticky, ...real];
  }

  function peersOf(t: MockTorrent): Record<string, Json> {
    const out: Record<string, Json> = {};
    const countries = prefs.resolve_peer_countries === true;
    for (const p of t.peers) {
      const key = p.ip.includes(":") ? `[${p.ip}]:${p.port}` : `${p.ip}:${p.port}`;
      out[key] = {
        client: p.client,
        peer_id_client: p.client.split(" ")[0],
        connection: p.connection,
        // null while countries are not looked up (torrentPeersAction)
        country: countries ? p.country : null,
        country_code: countries ? p.country_code : null,
        dl_speed: p.dl_speed,
        up_speed: p.up_speed,
        downloaded: Math.round(p.dl_speed * 300),
        uploaded: Math.round(p.up_speed * 300),
        files: "",
        flags: p.flags,
        flags_desc: "",
        ip: p.ip,
        port: p.port,
        progress: p.progress,
        relevance: p.progress,
        host_name: "",
      };
    }
    return out;
  }

  function pieceStates(t: MockTorrent): number[] {
    const pieces = Math.min(Math.ceil(t.size / t.piece_size), 4000);
    const have = Math.floor(pieces * t.progress);
    const states: number[] = [];
    // Deterministic pattern: mostly in order, a few gaps and pieces in flight
    for (let i = 0; i < pieces; i++) {
      const wobble = ((i * 7919) % 97) / 97;
      if (i < have * 0.9 || (i < have * 1.1 && wobble < 0.6)) states.push(2);
      else if (i < have * 1.12 && wobble < 0.8) states.push(1);
      else states.push(0);
    }
    return states;
  }

  let rssUid = 0;

  /** Paths in rss/* are names joined with "\\" (Item::PathSeparator in rss_item.cpp). */
  function rssFind(path: string): MockFeed | MockFolder | undefined {
    if (!path) return rssTree;
    let node: MockFeed | MockFolder | undefined = rssTree;
    for (const part of path.split("\\")) node = node?.kind === "folder" ? node.children[part] : undefined;
    return node;
  }

  /** A rule as qBittorrent keeps it (AutoDownloadRule::fromJsonObject and toJsonObject). */
  function storedRule(def: Record<string, unknown>): Record<string, unknown> {
    // the fields of before 4.6 count only without torrentParams
    const params = (def.torrentParams as Json | undefined) ?? {
      save_path: def.savePath,
      category: def.assignedCategory,
      stopped: def.addPaused,
    };
    const { stopped, ...rest } = params as Record<string, unknown>;
    return {
      enabled: true,
      priority: 0,
      useRegex: false,
      mustContain: "",
      mustNotContain: "",
      episodeFilter: "",
      lastMatch: "",
      ignoreDays: 0,
      smartFilter: false,
      previouslyMatchedEpisodes: [],
      ...def,
      affectedFeeds: typeof def.affectedFeeds === "string" ? [def.affectedFeeds] : (def.affectedFeeds ?? []),
      torrentParams: {
        ...rest,
        category: rest.category ?? "",
        tags: rest.tags ?? [],
        save_path: rest.save_path ?? "",
        ...(typeof stopped === "boolean" ? { stopped } : {}),
      },
    };
  }

  function rssParent(path: string): { parent?: MockFolder; name: string } {
    const parts = path.split("\\");
    const name = parts.pop() ?? "";
    const parent = rssFind(parts.join("\\"));
    return { parent: parent?.kind === "folder" ? parent : undefined, name };
  }

  function rssFeeds(node: MockFeed | MockFolder): MockFeed[] {
    return node.kind === "feed" ? [node] : Object.values(node.children).flatMap(rssFeeds);
  }

  function rssJson(folder: MockFolder, withData: boolean): Json {
    const out: Json = {};
    for (const [name, item] of Object.entries(folder.children)) {
      if (item.kind === "folder") {
        out[name] = rssJson(item, withData);
        continue;
      }
      out[name] = {
        uid: item.uid,
        ...(item.refreshInterval ? { refreshInterval: item.refreshInterval } : {}),
        url: item.url,
        ...(withData
          ? {
              title: item.title,
              lastBuildDate: new Date((options.now - 600) * 1000).toUTCString(),
              isLoading: false,
              hasError: item.hasError ?? false,
              articles: item.articles.map((a) => ({
                id: a.id,
                date: new Date((options.now - a.ageMinutes * 60) * 1000).toISOString(),
                title: a.title,
                author: "",
                description: a.description,
                torrentURL: a.torrentURL,
                link: a.link,
                isRead: a.isRead,
              })),
            }
          : {}),
      };
    }
    return out;
  }

  /** A made-up multi-file torrent for the metadata preview of the add dialog. */
  function metadataInfo(seed: string, name: string): Json {
    const files = [
      { path: `${name}/${name}.mkv`, length: 4.2 * units.GB },
      { path: `${name}/Untertitel/${name}.de.srt`, length: 61 * units.KB },
      { path: `${name}/Untertitel/${name}.en.srt`, length: 58 * units.KB },
      { path: `${name}/Extras/Making-of.mkv`, length: 640 * units.MB },
    ];
    return {
      infohash_v1: seed,
      infohash_v2: "",
      hash: seed,
      info: {
        name,
        length: files.reduce((s, f) => s + f.length, 0),
        piece_length: 4 * 1024 * 1024,
        pieces_num: 1200,
        private: false,
        files,
      },
      trackers: [{ url: "udp://tracker.opentrackr.org:1337/announce", tier: 0 }],
    };
  }

  function json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  }
  const text = (body: string, status = 200) =>
    new Response(body, { status, headers: { "content-type": "text/plain; charset=UTF-8" } });

  async function params(req: Request, url: URL): Promise<URLSearchParams & { files?: File[] }> {
    // "+" becomes a space after decoding, so an escaped one is lost too (requestparser.cpp, parseRequestLine)
    if (req.method !== "POST")
      return new URLSearchParams([...url.searchParams].map(([key, value]) => [key, value.replaceAll("+", " ")]));
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await req.formData();
      const out = new URLSearchParams() as URLSearchParams & { files?: File[] };
      out.files = [];
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") out.set(key, value);
        else out.files.push(value);
      }
      return out;
    }
    return new URLSearchParams(await req.text());
  }

  /** "SID" until 5.1, since 5.2 with the port of the WebUI (configure in webapplication.cpp). */
  const cookieName = (req: Request) =>
    older(options.webapi, "2.11.9") ? "SID" : `QBT_SID_${new URL(req.url).port || 80}`;

  function hasSession(req: Request): boolean {
    if (!options.auth) return true;
    const cookie = req.headers.get("cookie") ?? "";
    return cookie.split(/;\s*/).some((c) => c === `${cookieName(req)}=${SID}` && sessions.has(SID));
  }

  function addTorrent(p: URLSearchParams & { files?: File[] }) {
    // A torrent that is already there fails (addTorrent_impl in sessionimpl.cpp)
    const hashOf = (u: string) => /xt=urn:btih:([0-9a-f]{40})/i.exec(u)?.[1]?.toLowerCase();
    const links = (p.get("urls") ?? "")
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean);
    const newLinks = links.filter((u, i) => {
      const hash = hashOf(u);
      return !hash || (!find(hash) && links.findIndex((l) => hashOf(l) === hash) === i);
    });
    const hashes = newLinks.map(hashOf);
    const names = [
      ...newLinks.map((u) => {
        const dn = /[?&]dn=([^&]+)/.exec(u)?.[1];
        return dn ? decodeURIComponent(dn.replaceAll("+", " ")) : (u.split("/").pop() ?? u);
      }),
      ...(p.files ?? []).map((f) => f.name.replace(/\.torrent$/, "")),
    ];
    const category = p.get("category") ?? "";
    // The category's folder only with automatic management or the option for it
    // (suggestedSavePath and initLoadTorrentParams in sessionimpl.cpp)
    const savepath = p.get("savepath") ?? "";
    const autoTmm = p.has("autoTMM") ? p.get("autoTMM") === "true" : !savepath && prefs.auto_tmm_enabled === true;
    const suggested =
      autoTmm || prefs.use_category_paths_in_manual_mode === true
        ? categorySavePath(category, categories, "/downloads", { subcategories: !older(options.webapi, "2.15.0") })
        : "/downloads";
    const ids: string[] = [];
    for (const [i, name] of names.entries()) {
      addCounter++;
      const hash = hashes[i] ?? (addCounter.toString(16).padStart(8, "0") + "ab".repeat(16)).slice(0, 40);
      ids.push(hash);
      const stopped = p.has("stopped") ? p.get("stopped") === "true" : prefs.add_stopped_enabled === true;
      torrents.push({
        hash,
        name: p.get("rename") || name,
        category,
        tags: (p.get("tags") ?? "").split(",").filter(Boolean),
        state: stopped ? "stoppedDL" : "metaDL",
        size: 0,
        progress: 0,
        dlspeed: 0,
        upspeed: 0,
        ratio: 0,
        num_seeds: 0,
        num_complete: 0,
        num_leechs: 0,
        num_incomplete: 0,
        added_ago: 0,
        time_active: 0,
        piece_size: 4 * 1024 * 1024,
        save_path: (!autoTmm && savepath) || suggested,
        comment: "",
        created_by: "",
        seq_dl: p.get("sequentialDownload") === "true",
        f_l_piece_prio: p.get("firstLastPiecePrio") === "true",
        auto_tmm: autoTmm,
        files: (p.get("filePriorities") ?? "")
          .split(",")
          .filter(Boolean)
          .map((prio, i) => ({
            name: `${name}/file-${i + 1}`,
            size: 100 * units.MB,
            progress: 0,
            priority: Number(prio),
          })),
        trackers: [],
        webseeds: [],
        peers: [],
      });
    }
    for (const name of names) {
      logMessages.push({
        id: logMessages.length,
        timestamp: now(),
        type: 1,
        message: `Added new torrent. Torrent: "${name}"`,
      });
    }
    return { ids, failed: links.length - newLinks.length };
  }

  async function handleApi(req: Request, url: URL, endpoint: string): Promise<Response> {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== (req.headers.get("host") ?? url.host)) return text("Unauthorized", 401);
    if (endpoint === "auth/login") {
      if (req.method !== "POST") return text("Method Not Allowed", 405);
      const p = await params(req, url);
      // "Ok." and "Fails." with 200 until 5.1; nothing (204) and 401 since (WebAPI 2.11.8, 2.14.0)
      const plain = older(options.webapi, "2.11.8");
      const done = (cookie?: string) =>
        new Response(plain ? "Ok." : null, {
          status: plain ? 200 : 204,
          headers: { "content-type": "text/plain", ...(cookie ? { "set-cookie": cookie } : {}) },
        });
      if (hasSession(req)) return done();
      if (failedLogins >= MAX_FAILED_LOGINS) {
        return text("Your IP address has been banned after too many failed authentication attempts.", 403);
      }
      if (p.get("username") === "admin" && p.get("password") === "adminadmin") {
        failedLogins = 0;
        sessions.add(SID);
        // the state of sync/maindata belongs to the session
        sync = { sentId: 0, sent: {}, acceptedId: 0, accepted: {} };
        return done(`${cookieName(req)}=${SID}; HttpOnly; SameSite=Lax; path=/`);
      }
      failedLogins++;
      return older(options.webapi, "2.14.0") ? text("Fails.") : text("Unauthorized", 401);
    }
    if (!hasSession(req)) return text("Forbidden", 403);

    if (older(options.webapi, endpointSince[endpoint] ?? "0")) return text("Not Found", 404);
    if (postOnly.has(endpoint) && req.method !== "POST") return text("Method Not Allowed", 405);

    const p = await params(req, url);
    const list = () => selected(p.get("hashes"));
    const ok = () => text("");

    switch (endpoint) {
      case "auth/logout":
        sessions.clear();
        return ok();
      case "app/version":
        return text("v5.3.0");
      case "app/webapiVersion":
        return text(options.webapi);
      case "app/defaultSavePath":
        return text("/downloads");
      case "sync/maindata":
        return json(maindata(Number(p.get("rid") ?? 0)));
      case "sync/torrentPeers": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const rid = Number(p.get("rid") ?? 0);
        const state = peersOf(t);
        const lastRid = rid > 0 ? lastPeers.rid : 0;
        if (lastRid > 0 && lastRid === rid) acceptedPeers = lastPeers;
        const full = lastRid === 0 || acceptedPeers.rid !== rid;
        if (full) acceptedPeers = { rid: 0, peers: {} };
        const prev = acceptedPeers.peers;
        const id = lastRid + 1;
        lastPeers = { rid: id, peers: state };
        const show_flags = prefs.resolve_peer_countries === true;
        if (full) return json({ rid: id, full_update: true, show_flags, peers: state });
        const changed: Json = {};
        for (const [k, v] of Object.entries(state)) {
          const d = prev[k] ? diffMap(prev[k] as Json, v) : v;
          if (Object.keys(d).length) changed[k] = d;
        }
        const removed = Object.keys(prev).filter((k) => !state[k]);
        return json({ rid: id, peers: changed, ...(removed.length ? { peers_removed: removed } : {}) });
      }
      case "torrents/properties": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const s = serialize(t);
        return json({
          infohash_v1: t.hash,
          infohash_v2: "",
          name: t.name,
          hash: t.hash,
          time_elapsed: t.time_active,
          seeding_time: s.seeding_time,
          eta: s.eta,
          nb_connections: s.connections_count,
          nb_connections_limit: 100,
          total_downloaded: s.downloaded,
          total_downloaded_session: s.downloaded_session,
          total_uploaded: s.uploaded,
          total_uploaded_session: s.uploaded_session,
          dl_speed: s.dlspeed,
          dl_speed_avg: Math.round(Number(s.downloaded) / Math.max(1, t.time_active)),
          up_speed: s.upspeed,
          up_speed_avg: Math.round(Number(s.uploaded) / Math.max(1, t.time_active)),
          dl_limit: -1,
          up_limit: -1,
          total_wasted: 0,
          seeds: t.num_seeds,
          seeds_total: t.num_complete,
          peers: t.num_leechs,
          peers_total: t.num_incomplete,
          share_ratio: t.ratio,
          popularity: 0.1,
          availability: s.availability,
          reannounce: s.reannounce,
          total_size: t.size,
          pieces_num: s.pieces_num,
          piece_size: t.piece_size,
          pieces_have: s.pieces_have,
          created_by: t.created_by,
          is_private: t.private ?? false,
          private: t.private ?? false,
          addition_date: s.added_on,
          last_seen: s.seen_complete,
          completion_date: s.completion_on,
          creation_date: s.creation_date,
          save_path: t.save_path,
          download_path: "",
          comment: t.comment,
          has_metadata: true,
          progress: t.progress,
        });
      }
      case "torrents/files": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        return json(
          t.files.map((f, index) => ({
            index,
            name: f.name,
            size: f.size,
            progress: f.progress,
            priority: f.priority,
            is_seed: f.progress >= 1,
            piece_range: [0, Math.ceil(f.size / t.piece_size)],
            availability: f.progress >= 1 ? 1 : 0.8,
          })),
        );
      }
      case "torrents/trackers": {
        const t = find(p.get("hash"));
        return t ? json(trackersOf(t)) : text("Not Found", 404);
      }
      case "torrents/webseeds": {
        const t = find(p.get("hash"));
        return t ? json(t.webseeds.map((u) => ({ url: u }))) : text("Not Found", 404);
      }
      case "torrents/pieceStates": {
        const t = find(p.get("hash"));
        return t ? json(pieceStates(t)) : text("Not Found", 404);
      }
      case "torrents/pieceAvailability": {
        const t = find(p.get("hash"));
        // peers have more of the beginning, a few pieces are rare
        return t
          ? json(
              pieceStates(t).map((_, i, all) =>
                Math.max(0, Math.round(38 * (1 - (0.7 * i) / all.length)) - ((i * 7919) % 13)),
              ),
            )
          : text("Not Found", 404);
      }
      case "torrents/export": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        return new Response(`d4:info d4:name${t.name.length}:${t.name}ee`, {
          headers: { "content-type": "application/x-bittorrent" },
        });
      }
      case "torrents/start":
        for (const t of list()) {
          if (t.state === "stoppedDL") t.state = t.dlspeed > 0 ? "downloading" : "stalledDL";
          else if (t.state === "stoppedUP") t.state = t.upspeed > 0 ? "uploading" : "stalledUP";
        }
        return ok();
      case "torrents/stop":
        for (const t of list()) {
          if (!t.state.startsWith("stopped")) t.state = t.progress >= 1 ? "stoppedUP" : "stoppedDL";
          t.force_start = false;
        }
        return ok();
      case "torrents/setForceStart":
        for (const t of list()) {
          t.force_start = p.get("value") === "true";
          if (t.force_start) t.state = t.progress >= 1 ? "forcedUP" : "forcedDL";
        }
        return ok();
      case "torrents/delete": {
        const remove = new Set(list().map((t) => t.hash));
        torrents = torrents.filter((t) => !remove.has(t.hash));
        return ok();
      }
      case "torrents/recheck":
        for (const t of list()) t.state = t.progress >= 1 ? "checkingUP" : "checkingDL";
        return ok();
      case "torrents/reannounce":
        return ok();
      case "torrents/setCategory": {
        const category = p.get("category") ?? "";
        if (category && !categories[category]) return text("Conflict", 409);
        for (const t of list()) t.category = category;
        return ok();
      }
      case "torrents/addTags": {
        const add = (p.get("tags") ?? "").split(",").filter(Boolean);
        for (const tag of add) if (!tags.includes(tag)) tags.push(tag);
        for (const t of list()) for (const tag of add) if (!t.tags.includes(tag)) t.tags.push(tag);
        return ok();
      }
      case "torrents/removeTags": {
        const rm = (p.get("tags") ?? "").split(",").filter(Boolean);
        for (const t of list()) t.tags = t.tags.filter((tag) => !rm.includes(tag));
        return ok();
      }
      case "torrents/setAutoManagement":
        for (const t of list()) t.auto_tmm = p.get("enable") === "true";
        return ok();
      case "torrents/toggleSequentialDownload":
        for (const t of list()) t.seq_dl = !t.seq_dl;
        return ok();
      case "torrents/toggleFirstLastPiecePrio":
        for (const t of list()) t.f_l_piece_prio = !t.f_l_piece_prio;
        return ok();
      case "torrents/setSuperSeeding":
        for (const t of list()) t.super_seeding = p.get("value") === "true";
        return ok();
      case "torrents/setLocation":
        for (const t of list()) t.save_path = p.get("location") ?? t.save_path;
        return ok();
      case "torrents/rename": {
        const t = find(p.get("hash"));
        if (t) t.name = p.get("name") ?? t.name;
        return ok();
      }
      case "torrents/topPrio":
      case "torrents/bottomPrio":
      case "torrents/increasePrio":
      case "torrents/decreasePrio": {
        const where = { topPrio: "top", bottomPrio: "bottom", increasePrio: "up", decreasePrio: "down" }[
          endpoint.slice("torrents/".length) as "topPrio"
        ];
        moveInQueue(list(), where);
        return ok();
      }
      case "torrents/setDownloadLimit":
        for (const t of list()) t.dl_limit = Number(p.get("limit"));
        return ok();
      case "torrents/setUploadLimit":
        for (const t of list()) t.up_limit = Number(p.get("limit"));
        return ok();
      case "torrents/setShareLimits":
        for (const t of list()) {
          t.share = {
            ratioLimit: Number(p.get("ratioLimit")),
            seedingTimeLimit: Number(p.get("seedingTimeLimit")),
            inactiveSeedingTimeLimit: Number(p.get("inactiveSeedingTimeLimit")),
            shareLimitAction: p.get("shareLimitAction") ?? "Default",
            shareLimitsMode: p.get("shareLimitsMode") ?? "Default",
          };
        }
        return ok();
      case "torrents/setComment":
        for (const t of list()) t.comment = (p.get("comment") ?? "").trim();
        return ok();
      case "clientdata/load": {
        const keys = JSON.parse(p.get("keys") || "null") as string[] | null;
        return json(Object.fromEntries(Object.entries(clientData).filter(([k]) => !keys || keys.includes(k))));
      }
      case "clientdata/store":
        // null removes an entry (clientdatastorage.cpp, storeData)
        for (const [k, v] of Object.entries(JSON.parse(p.get("data") ?? "{}") as Json)) {
          if (v === null) delete clientData[k];
          else clientData[k] = v;
        }
        return ok();
      case "torrents/createCategory": {
        const name = p.get("category") ?? "";
        if (!name || categories[name]) return text("Conflict", 409);
        categories[name] = { name, savePath: "", ...categoryOptions(p) };
        return ok();
      }
      case "torrents/editCategory": {
        const name = p.get("category") ?? "";
        const category = categories[name];
        if (!category) return text("Conflict", 409);
        // before 5.3 what is not sent is reset (editCategoryAction at release-5.0.0 … 5.2.0)
        if (older(options.webapi, "2.16.2")) category.download_path = null;
        Object.assign(category, categoryOptions(p));
        return ok();
      }
      case "torrents/removeCategories":
        // with the subcategories; torrents move to the parent (removeCategory in sessionimpl.cpp)
        for (const name of (p.get("categories") ?? "").split("\n")) {
          const within = (c: string) => `${c}/`.startsWith(`${name}/`);
          for (const c of Object.keys(categories)) if (within(c)) delete categories[c];
          for (const t of torrents)
            if (within(t.category)) t.category = name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "";
        }
        return ok();
      case "torrents/createTags":
        for (const tag of (p.get("tags") ?? "").split(",").filter(Boolean)) if (!tags.includes(tag)) tags.push(tag);
        return ok();
      case "torrents/deleteTags": {
        const rm = (p.get("tags") ?? "").split(",");
        tags = tags.filter((t) => !rm.includes(t));
        for (const t of torrents) t.tags = t.tags.filter((tag) => !rm.includes(tag));
        return ok();
      }
      case "torrents/renameFile":
      case "torrents/renameFolder": {
        const t = find(p.get("hash"));
        const oldPath = p.get("oldPath") ?? "";
        const newPath = p.get("newPath") ?? "";
        if (!t) return text("Not Found", 404);
        const folder = endpoint.endsWith("Folder");
        // the new name must be free (torrentcontenthandler.cpp)
        if (
          t.files.some((f) => (folder ? f.name.startsWith(`${newPath}/`) : f.name === newPath && newPath !== oldPath))
        )
          return text("Already exists", 409);
        let hit = false;
        for (const f of t.files) {
          if (folder ? f.name.startsWith(`${oldPath}/`) : f.name === oldPath) {
            f.name = folder ? newPath + f.name.slice(oldPath.length) : newPath;
            hit = true;
          }
        }
        return hit ? ok() : text("Conflict", 409);
      }
      case "torrents/fetchMetadata": {
        // Like qBittorrent: decoded once more, then 202 while fetching, then 200 with the file list
        const source = percentDecoded(p.get("source") ?? "");
        const hash = /btih:([0-9a-f]{40})/i.exec(source)?.[1]?.toLowerCase() ?? source.toLowerCase();
        const calls = (metadataRequests.get(hash) ?? 0) + 1;
        metadataRequests.set(hash, calls);
        const name = /[?&]dn=([^&]+)/.exec(source)?.[1];
        if (calls < 2) return json({ infohash_v1: hash, infohash_v2: "", hash }, 202);
        return json(metadataInfo(hash, name ? decodeURIComponent(name.replaceAll("+", " ")) : hash));
      }
      case "torrents/saveMetadata": {
        // the .torrent of a magnet link once fetchMetadata has it (saveMetadataAction)
        const source = percentDecoded(p.get("source") ?? "");
        const hash = /btih:([0-9a-f]{40})/i.exec(source)?.[1]?.toLowerCase();
        if (!hash) return text("Not Found", 404);
        if ((metadataRequests.get(hash) ?? 0) < 2) return text("Metadata is not yet available", 409);
        return new Response(`d4:infod4:name40:${hash}ee`, {
          headers: {
            "content-type": "application/x-bittorrent",
            "content-disposition": `attachment; filename="${hash}.torrent"`,
          },
        });
      }
      case "torrents/downloadFile": {
        // a finished file of the torrent by index (downloadFileAction)
        const t = find(p.get("hash"));
        if (!t) return text("Torrent not found", 404);
        const file = t.files[Number(p.get("file"))];
        if (!file) return text("File index is out of bounds", 409);
        if (file.progress < 1) return text("File not fully downloaded", 409);
        const name = file.name.split("/").pop() ?? file.name;
        return new Response(`content of ${file.name}`, {
          headers: {
            "content-type": "application/octet-stream",
            "content-disposition": `attachment; filename="${name}"`,
          },
        });
      }
      case "app/getDirectoryContent": {
        // folders of a small made-up disk: /downloads with the category folders, and /data
        const dir = (p.get("dirPath") ?? "").replace(/\/+$/, "") || "/";
        const tree: Record<string, string[]> = {
          "/": ["/config", "/data", "/downloads"],
          "/downloads": [
            ...new Set([...Object.values(categories).map((c) => c.savePath || ""), "/downloads/incomplete"]),
          ].filter((x) => x.startsWith("/downloads/")),
          "/data": ["/data/filme", "/data/serien"],
          "/config": ["/config/qBittorrent"],
        };
        if (!(dir in tree)) return text("Directory does not exist", 404);
        const files = p.get("mode") === "all" && dir === "/data" ? ["/data/notizen.txt"] : [];
        return json([...tree[dir]!, ...files]);
      }
      case "app/getFreeSpaceAtPath":
        return text(String(412 * units.GB));
      case "torrents/parseMetadata":
        return json((p.files ?? []).map((f) => metadataInfo(f.name, f.name.replace(/\.torrent$/, ""))));
      case "search/plugins":
        return json(
          plugins.map((pl) => ({
            name: pl.name,
            fullName: pl.fullName,
            version: pl.version,
            url: pl.url,
            enabled: pl.enabled,
            supportedCategories: [
              { id: "all", name: "All categories" },
              ...pl.categories.map((c) => ({ id: c, name: c[0]!.toUpperCase() + c.slice(1) })),
            ],
          })),
        );
      case "search/start": {
        if (options.noPython) return text("Python must be installed to use the Search Engine.", 409);
        // MAX_CONCURRENT_SEARCHES in searchjobmanager.cpp
        if ([...searches.values()].filter((job) => !job.stopped).length >= 5) {
          return text("Unable to create more than 5 concurrent searches.", 409);
        }
        const wantedPlugins = (p.get("plugins") ?? "enabled").split("|");
        const engines =
          wantedPlugins[0] === "all"
            ? plugins.map((pl) => pl.name)
            : wantedPlugins[0] === "enabled"
              ? plugins.filter((pl) => pl.enabled).map((pl) => pl.name)
              : wantedPlugins;
        searchCounter++;
        searches.set(searchCounter, {
          pattern: p.get("pattern") ?? "",
          results: searchCorpus(p.get("pattern") ?? "", p.get("category") ?? "all", engines),
          polls: 0,
          stopped: false,
        });
        return json({ id: searchCounter });
      }
      case "search/stop":
      case "search/delete": {
        const job = searches.get(Number(p.get("id")));
        if (!job) return text("Not Found", 404);
        if (endpoint === "search/delete") searches.delete(Number(p.get("id")));
        else job.stopped = true;
        return ok();
      }
      case "search/results": {
        // Results arrive in steps of four, one step per request, like plugins that answer one by one
        const job = searches.get(Number(p.get("id")));
        if (!job) return text("Not Found", 404);
        if (!job.stopped) job.polls++;
        const available = job.stopped ? job.results.length : Math.min(job.results.length, job.polls * 4);
        if (available >= job.results.length) job.stopped = true;
        const offset = Number(p.get("offset") ?? 0);
        return json({
          status: job.stopped ? "Stopped" : "Running",
          total: available,
          results: job.results.slice(offset, available).map((r) => {
            const plugin = plugins.find((pl) => pl.name === r.engine);
            const hash = r.fileName
              .split("")
              .reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
              .toString(16)
              .padStart(8, "0");
            return {
              fileName: r.fileName,
              fileUrl: `magnet:?xt=urn:btih:${hash.repeat(5)}&dn=${encodeURIComponent(r.fileName)}`,
              fileSize: r.fileSize,
              nbSeeders: r.nbSeeders,
              nbLeechers: r.nbLeechers,
              engineName: plugin?.fullName ?? r.engine,
              siteUrl: plugin?.url ?? "",
              descrLink: `${plugin?.url ?? "https://example.org"}/details/${encodeURIComponent(r.fileName)}`,
              pubDate: options.now - r.age,
            };
          }),
        });
      }
      case "search/enablePlugin": {
        const names = (p.get("names") ?? "").split("|");
        for (const pl of plugins) if (names.includes(pl.name)) pl.enabled = p.get("enable") === "true";
        return ok();
      }
      case "search/uninstallPlugin": {
        const names = (p.get("names") ?? "").split("|");
        plugins = plugins.filter((pl) => !names.includes(pl.name));
        return ok();
      }
      case "search/installPlugin": {
        for (const source of (p.get("sources") ?? "").split("|").filter(Boolean)) {
          const name = (source.split("/").pop() ?? source)
            .replace(/\.py$/, "")
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
          if (name && !plugins.some((pl) => pl.name === name)) {
            plugins.push({
              name,
              fullName: name,
              version: "1.0",
              url: source,
              enabled: true,
              categories: ["software"],
            });
          }
        }
        return ok();
      }
      case "search/updatePlugins":
        return ok();
      case "rss/items":
        return json(rssJson(rssTree, p.get("withData") === "true"));
      case "rss/addFolder": {
        const { parent, name } = rssParent(p.get("path") ?? "");
        if (!parent || !name || parent.children[name]) return text("Conflict", 409);
        parent.children[name] = { kind: "folder", children: {} };
        return ok();
      }
      case "rss/addFeed": {
        const url = p.get("url") ?? "";
        const { parent, name } = rssParent(p.get("path") || url);
        if (!parent || !name || parent.children[name]) return text("Conflict", 409);
        rssUid++;
        parent.children[name] = {
          kind: "feed",
          uid: `{22222222-0000-0000-0000-${String(rssUid).padStart(12, "0")}}`,
          url,
          title: name,
          articles: [],
        };
        return ok();
      }
      case "rss/setFeedURL": {
        const item = rssFind(p.get("path") ?? "");
        if (item?.kind !== "feed") return text("Conflict", 409);
        item.url = p.get("url") ?? item.url;
        return ok();
      }
      case "rss/setFeedRefreshInterval": {
        const item = rssFind(p.get("path") ?? "");
        if (item?.kind !== "feed") return text("Conflict", 409);
        item.refreshInterval = Number(p.get("refreshInterval")) || undefined;
        return ok();
      }
      case "rss/removeItem": {
        const { parent, name } = rssParent(p.get("path") ?? "");
        if (!parent || !name || !parent.children[name]) return text("Conflict", 409);
        delete parent.children[name];
        return ok();
      }
      case "rss/moveItem": {
        const from = rssParent(p.get("itemPath") ?? "");
        const to = rssParent(p.get("destPath") ?? "");
        const item = from.parent && from.name ? from.parent.children[from.name] : undefined;
        if (!item || !to.parent || !to.name || to.parent.children[to.name]) return text("Conflict", 409);
        delete from.parent!.children[from.name];
        to.parent.children[to.name] = item;
        if (item.kind === "feed") item.title = to.name;
        return ok();
      }
      case "rss/refreshItem":
        return ok();
      case "rss/markAsRead": {
        const item = rssFind(p.get("itemPath") ?? "");
        if (!item) return text("Conflict", 409);
        const id = p.get("articleId");
        for (const feed of rssFeeds(item)) {
          for (const a of feed.articles) if (!id || a.id === id) a.isRead = true;
        }
        return ok();
      }
      case "rss/rules":
        return json(rssRules);
      case "rss/setRule": {
        const name = p.get("ruleName") ?? "";
        if (!name) return text("Bad Request", 400);
        rssRules[name] = storedRule(JSON.parse(p.get("ruleDef") ?? "{}"));
        return ok();
      }
      case "rss/renameRule": {
        // an unknown rule or a name that is taken changes nothing, and qBittorrent does not say so
        const rule = rssRules[p.get("ruleName") ?? ""];
        if (!rule || rssRules[p.get("newRuleName") ?? ""]) return ok();
        delete rssRules[p.get("ruleName") ?? ""];
        rssRules[p.get("newRuleName") ?? ""] = rule;
        return ok();
      }
      case "rss/removeRule":
        delete rssRules[p.get("ruleName") ?? ""];
        return ok();
      case "rss/matchingArticles": {
        const rule = rssRules[p.get("ruleName") ?? ""];
        if (!rule) return text("Not Found", 404);
        const out: Record<string, string[]> = {};
        for (const feed of rssFeeds(rssTree)) {
          if (!(rule.affectedFeeds as string[] | undefined)?.includes(feed.url)) continue;
          const titles = feed.articles
            .filter(
              (a) =>
                matchRule(a.title, {
                  mustContain: String(rule.mustContain ?? ""),
                  mustNotContain: String(rule.mustNotContain ?? ""),
                  useRegex: rule.useRegex === true,
                  episodeFilter: String(rule.episodeFilter ?? ""),
                }).ok,
            )
            .map((a) => a.title);
          if (titles.length) out[feed.title] = titles;
        }
        return json(out);
      }
      case "transfer/toggleSpeedLimitsMode":
        altSpeed = !altSpeed;
        return ok();
      case "transfer/pauseSession":
        sessionPaused = true;
        return ok();
      case "transfer/resumeSession":
        sessionPaused = false;
        return ok();
      case "app/preferences":
        return json(prefs);
      case "app/setPreferences": {
        const changes = JSON.parse(p.get("json") ?? "{}") as Record<string, string | number | boolean>;
        if ("web_ui_username" in changes && !/^[^:]{3,}$/.test(String(changes.web_ui_username))) {
          return text("WebUI username must be at least 3 characters long", 400);
        }
        if ("web_ui_password" in changes && String(changes.web_ui_password).length < 6) {
          return text("WebUI password must be at least 6 characters long", 400);
        }
        // one half of a time is ignored
        for (const time of ["schedule_from", "schedule_to"]) {
          if (`${time}_hour` in changes !== `${time}_min` in changes) {
            delete changes[`${time}_hour`];
            delete changes[`${time}_min`];
          }
        }
        // a share limit is one number, -1 when it is off; the switch alone turns nothing on
        for (const limit of ["max_ratio", "max_seeding_time", "max_inactive_seeding_time"]) {
          if (!(limit in changes) && !(`${limit}_enabled` in changes)) continue;
          const value = changes[`${limit}_enabled`] === false ? -1 : Number(changes[limit] ?? prefs[limit]);
          changes[limit] = value;
          changes[`${limit}_enabled`] = value >= 0;
        }
        // the random port is port 0
        if (changes.random_port === true) changes.listen_port = 0;
        if ("listen_port" in changes || "random_port" in changes) {
          changes.random_port = Number(changes.listen_port ?? prefs.listen_port) === 0;
        }
        for (const [key, value] of Object.entries(changes)) {
          if (key === "web_ui_password" || readOnlyPrefs.has(key)) continue;
          // the hour and the minute of the schedule count only together (setPreferencesAction)
          const other =
            /^schedule_(from|to)_/.test(key) && key.replace(/hour$|min$/, (part) => (part === "min" ? "hour" : "min"));
          if (other && !(other in changes)) continue;
          if (key in prefs) prefs[key] = value;
          if (key === "current_network_interface") prefs.current_interface_name = String(value);
        }
        return ok();
      }
      case "app/networkInterfaceList":
        return json([
          { name: "tun0", value: "tun0" },
          { name: "eth0", value: "eth0" },
          { name: "lo", value: "lo" },
        ]);
      case "app/networkInterfaceAddressList": {
        const iface = p.get("iface") ?? "";
        const list: Record<string, string[]> = {
          tun0: ["10.2.0.2"],
          eth0: ["192.168.1.20", "fe80::1"],
          lo: ["127.0.0.1", "::1"],
          "": ["10.2.0.2", "192.168.1.20", "127.0.0.1"],
        };
        return json(list[iface] ?? []);
      }
      case "torrents/filePrio": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const priority = Number(p.get("priority"));
        for (const id of (p.get("id") ?? "").split("|")) {
          const f = t.files[Number(id)];
          if (f) f.priority = priority;
        }
        return ok();
      }
      case "torrents/addTrackers": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        for (const u of (p.get("urls") ?? "").split("\n").filter(Boolean)) {
          t.trackers.push({
            url: u.trim(),
            tier: t.trackers.length,
            status: 1,
            msg: "",
            num_seeds: -1,
            num_peers: -1,
            num_leeches: -1,
            num_downloaded: -1,
            next_in: 0,
          });
        }
        return ok();
      }
      case "torrents/editTracker": {
        const t = find(p.get("hash"));
        const tr = t?.trackers.find((x) => x.url === p.get("url"));
        if (!tr) return text("Conflict", 409);
        tr.url = p.get("newUrl") ?? tr.url;
        return ok();
      }
      case "torrents/removeTrackers": {
        const rm = (p.get("urls") ?? "").split("|");
        // 5.0 takes the URLs as they are (removeTrackersAction at release-5.0.0)
        if (!older(options.webapi, "2.11.4")) rm.splice(0, rm.length, ...rm.map(decodeURIComponent));
        const which = p.get("hash") ?? "";
        const many = !older(options.webapi, "2.11.9");
        const all = many && which === "*" ? torrents : many ? which.split("|").map(find) : [find(which)];
        for (const t of all) if (t) t.trackers = t.trackers.filter((x) => !rm.includes(x.url));
        return ok();
      }
      case "torrents/addWebSeeds": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const urls = (p.get("urls") ?? "").split("|").filter(Boolean).map(webSeedUrl);
        if (urls.includes(undefined)) return text("Not a valid URL", 400);
        t.webseeds.push(...urls.filter((u) => u !== undefined));
        return ok();
      }
      case "torrents/editWebSeed": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const from = webSeedUrl(p.get("origUrl") ?? "");
        const to = webSeedUrl(p.get("newUrl") ?? "");
        if (!from || !to) return text("Not a valid URL", 400);
        if (!t.webseeds.includes(from)) return text("Not an existing URL", 409);
        t.webseeds = t.webseeds.map((u) => (u === from ? to : u));
        return ok();
      }
      case "torrents/removeWebSeeds": {
        const t = find(p.get("hash"));
        if (!t) return text("Not Found", 404);
        const rm = (p.get("urls") ?? "").split("|").filter(Boolean).map(webSeedUrl);
        if (rm.includes(undefined)) return text("Not a valid URL", 400);
        t.webseeds = t.webseeds.filter((u) => !rm.includes(u));
        return ok();
      }
      case "torrents/addPeers":
        return (p.get("peers") ?? "").split("|").some((peer) => parsePeer(peer.trim()))
          ? ok()
          : text("No valid peers were specified", 400);
      case "transfer/banPeers": {
        // what is not "ip:port" or "[ip]:port" is skipped without a word (PeerAddress::parse)
        const banned = new Set((p.get("peers") ?? "").split("|").flatMap((peer) => parsePeer(peer.trim()) ?? []));
        for (const ip of banned) {
          peerLog.push({ id: peerLog.length, timestamp: now(), ip, blocked: false, reason: "Manually banned" });
        }
        for (const t of torrents) t.peers = t.peers.filter((x) => !banned.has(x.ip));
        return ok();
      }
      case "torrents/add": {
        const { ids, failed } = addTorrent(p);
        // a text before 5.2 (addAction at release-5.1.0), then the counts (torrentscontroller.cpp)
        if (older(options.webapi, "2.14.0")) return text(ids.length ? "Ok." : "Fails.");
        if (!ids.length) return text("Conflict", 409);
        return json({ success_count: ids.length, failure_count: failed, pending_count: 0, added_torrent_ids: ids });
      }
      case "app/rotateAPIKey": {
        // qbt_ and 28 signs (src/base/utils/apikey.cpp)
        const signs = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
        const key = `qbt_${Array.from({ length: 28 }, () => signs[Math.floor(Math.random() * signs.length)]).join("")}`;
        prefs.web_ui_api_key = key;
        return json({ apiKey: key });
      }
      case "app/deleteAPIKey":
        prefs.web_ui_api_key = "";
        return ok();
      case "app/sendTestEmail":
        logMessages.push({
          id: logMessages.length,
          timestamp: now(),
          type: 1,
          message: `Sending test email to ${prefs.mail_notification_email}`,
        });
        return ok();
      case "app/buildInfo":
        return json({
          qt: "6.9.2",
          libtorrent: "2.0.11.0",
          boost: "1.88.0",
          openssl: "3.5.4",
          zlib: "1.3.1",
          bitness: 64,
          platform: "linux",
        });
      case "app/processInfo":
        return json({ launch_time: options.now - 3 * 86400 });
      case "app/shutdown":
        sessions.clear();
        return ok();
      case "app/cookies":
        return json(cookies);
      case "app/setCookies": {
        try {
          const list = JSON.parse(p.get("cookies") ?? "") as MockCookie[];
          if (!Array.isArray(list)) return text("cookies must be array", 400);
          cookies = list;
        } catch {
          return text("Bad Request", 400);
        }
        return ok();
      }
      case "log/main": {
        return json(logAfter(logMessages, p.get("last_known_id")));
      }
      case "log/peers": {
        return json(logAfter(peerLog, p.get("last_known_id")));
      }
      case "torrentcreator/addTask": {
        if (!p.get("sourcePath")) return text("Missing required parameters", 400);
        const taskID = `mock-task-${++creatorCounter}`;
        creatorTasks.push({ taskID, params: new URLSearchParams(p), timeAdded: now(), polls: 0 });
        return json({ taskID });
      }
      case "torrentcreator/status": {
        const id = p.get("taskID");
        const list = id ? creatorTasks.filter((t) => t.taskID === id) : creatorTasks;
        if (id && !list.length) return text("Not Found", 404);
        return json(list.map((t) => creatorStatus(t, now())));
      }
      case "torrentcreator/torrentFile": {
        const task = creatorTasks.find((t) => t.taskID === p.get("taskID"));
        if (!task) return text("Not Found", 404);
        if (task.polls < 4) return text("Torrent creation is still unfinished.", 409);
        const name = (task.params.get("sourcePath") ?? "").split("/").filter(Boolean).pop() ?? task.taskID;
        return new Response(`d4:info d4:name${name.length}:${name}ee`, {
          headers: {
            "content-type": "application/x-bittorrent",
            "content-disposition": `attachment; filename="${name}.torrent"`,
          },
        });
      }
      case "torrentcreator/deleteTask": {
        const before = creatorTasks.length;
        creatorTasks = creatorTasks.filter((t) => t.taskID !== p.get("taskID"));
        return before === creatorTasks.length ? text("Not Found", 404) : ok();
      }
      default:
        return text("Not Found", 404);
    }
  }

  async function handle(req: Request): Promise<Response | undefined> {
    const url = new URL(req.url);
    // Test hook, not part of qBittorrent: POST /__mock/reset {"auth":true,"frozen":true}
    if (url.pathname === "/__mock/reset") {
      const body = req.method === "POST" ? ((await req.json().catch(() => ({}))) as MockOptions) : {};
      reset(body);
      return json({ ok: true });
    }
    // POST /__mock/finish {"hash":"…"}: the download of a torrent finishes
    if (url.pathname === "/__mock/finish") {
      const { hash } = (await req.json()) as { hash: string };
      const t = find(hash);
      if (!t) return text("Not Found", 404);
      Object.assign(t, { progress: 1, completed: t.size, amount_left: 0, state: "stalledUP", completion_on: now() });
      return json({ ok: true });
    }
    if (url.pathname.startsWith("/api/v2/")) return handleApi(req, url, url.pathname.slice("/api/v2/".length));
    return undefined;
  }

  return { handle, tick, reset, maindata, state: () => ({ torrents, categories, tags }) };
}
