import * as z from "zod/mini";
import type { ShareLimits } from "@/lib/share-limits";
import {
  buildInfoSchema,
  type Cookie,
  cookiesSchema,
  creatorTasksSchema,
  filesSchema,
  logMessagesSchema,
  logPeersSchema,
  maindataResponseSchema,
  matchingArticlesSchema,
  pieceStatesSchema,
  propertiesSchema,
  type RssRule,
  rssRulesSchema,
  rssTreeSchema,
  type SpeedPreferences,
  searchPluginsSchema,
  searchResultsSchema,
  speedPreferencesSchema,
  torrentInfoSchema,
  torrentPeersResponseSchema,
  trackersSchema,
  webseedsSchema,
} from "./schemas";

/**
 * Typed client for the qBittorrent WebUI API v2 on the same origin. The page is served
 * by qBittorrent under any path, so requests go to the relative "api/v2/…".
 * Endpoints and parameters: src/webui/api/*controller.cpp at release-5.3.0.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** True when qBittorrent wants a login: API calls without a session answer 403. */
export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

const base = "api/v2/";

type Params = Record<string, string | number | boolean | undefined>;

function toSearch(params: Params): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value));
  }
  return search;
}

/** Polling gives up after this long, so a dead connection (sleep, VPN) shows. */
const POLL_TIMEOUT = 20_000;

/** A proxy's answers for a server it can't reach: 502 to 504, and Cloudflare's 520 to 530. */
const proxyError = (status: number) => (status >= 502 && status <= 504) || (status >= 520 && status <= 530);

/** True when no answer came from qBittorrent itself: network errors, timeouts, a proxy's 502. */
export function isUnreachable(error: unknown): boolean {
  if (error instanceof ApiError) return proxyError(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(base + path, { credentials: "same-origin", ...init });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ApiError(res.status, text || res.statusText);
  }
  return res;
}

async function get<T>(path: string, schema: z.ZodMiniType<T>, params: Params = {}, init?: RequestInit): Promise<T> {
  const search = toSearch(params).toString();
  const res = await request(search ? `${path}?${search}` : path, init);
  return schema.parse(await res.json());
}

/**
 * Reads with free text go as POST: in a query string qBittorrent turns "+" into a space even when
 * it is escaped (requestparser.cpp, parseRequestLine). Actions that only read take both methods
 * (m_allowedMethod in webapplication.h).
 */
async function query<T>(path: string, schema: z.ZodMiniType<T>, params: Params): Promise<T> {
  return schema.parse(JSON.parse(await post(path, params)));
}

async function getText(path: string): Promise<string> {
  const res = await request(path);
  return res.text();
}

async function post(path: string, params: Params | FormData = {}): Promise<string> {
  const body = params instanceof FormData ? params : toSearch(params);
  const res = await request(path, { method: "POST", body });
  return res.text();
}

/** Schwarm's entries in qBittorrent's store for WebUIs start with this. */
const CLIENT_DATA = "schwarm.";

/**
 * For parameters that qBittorrent percent-decodes once more after parsing the request
 * (QUrl::fromPercentEncoding in torrentscontroller.cpp).
 */
const encoded = encodeURIComponent;

/**
 * The same for a web seed, which must then be a strictly valid URL (validateWebSeedUrl).
 * torrents/webseeds shows spaces unescaped, so they are escaped again here.
 */
const encodedUrl = (url: string) => encoded(url.trim().replace(/[\s"<>\\^`{|}]/g, encodeURIComponent));

const hashes = (list: string[]) => list.join("|");

export interface CreateTorrentOptions {
  sourcePath: string;
  /** Bytes; 0 lets qBittorrent choose. */
  pieceSize?: number;
  private?: boolean;
  /** libtorrent 2: "v1", "v2" or "hybrid". */
  format?: "v1" | "v2" | "hybrid";
  /** libtorrent 1.2 only. */
  optimizeAlignment?: boolean;
  paddedFileSizeLimit?: number;
  ignoreDotfiles?: boolean;
  startSeeding?: boolean;
  /** Where the .torrent goes on the server; empty keeps it only for download. */
  torrentFilePath?: string;
  trackers?: string[];
  urlSeeds?: string[];
  comment?: string;
  source?: string;
}

export type ContentLayout = "Original" | "Subfolder" | "NoSubfolder";
export type StopCondition = "None" | "MetadataReceived" | "FilesChecked";

export interface AddTorrentOptions {
  urls?: string[];
  files?: File[];
  savepath?: string;
  downloadPath?: string;
  useDownloadPath?: boolean;
  category?: string;
  tags?: string[];
  rename?: string;
  stopped?: boolean;
  sequentialDownload?: boolean;
  firstLastPiecePrio?: boolean;
  autoTMM?: boolean;
  contentLayout?: ContentLayout;
  stopCondition?: StopCondition;
  addToTopOfQueue?: boolean;
  /** "Skip hash check": seedMode in addAction (torrentscontroller.cpp), skip_checking before 5.3. */
  seedMode?: boolean;
  /** Bytes per second; 0 is unlimited. */
  dlLimit?: number;
  upLimit?: number;
  /** A search plugin that downloads the link itself (search results; addAction "downloader"). */
  downloader?: string;
  /** One priority per file index, after choosing files (addAction: "filePriorities"). */
  filePriorities?: number[];
}

/** What a category can set; what is left out stays as it is; before 5.3 not `downloadPath`. */
export interface CategoryOptions {
  savePath: string;
  /** Where its unfinished downloads go: null as in the settings, false in the save path. */
  downloadPath?: string | boolean | null;
  shareLimits?: ShareLimits;
}

/** createCategoryAction and editCategoryAction in torrentscontroller.cpp. */
function categoryParams({ savePath, downloadPath, shareLimits }: CategoryOptions): Params {
  const params: Params = { savePath, ...shareLimits };
  if (downloadPath !== undefined) {
    params.downloadPathEnabled = downloadPath === null ? "" : downloadPath !== false;
    if (typeof downloadPath === "string") params.downloadPath = downloadPath;
  }
  return params;
}

const addResultSchema = z.looseObject({ failure_count: z.number(), added_torrent_ids: z.array(z.string()) });

/** What became of the torrents: how many failed, and the ids of the added ones; before 5.2 only "Ok.". */
function addResult(body: string): { failed: number; ids: string[] } {
  if (!body.startsWith("{")) return { failed: 0, ids: [] };
  const result = addResultSchema.parse(JSON.parse(body));
  return { failed: result.failure_count, ids: result.added_torrent_ids };
}

export const api = {
  // auth (src/webui/api/authcontroller.cpp): 200 on success, 401 on wrong credentials
  login: (username: string, password: string) => post("auth/login", { username, password }),
  logout: () => post("auth/logout"),

  // app (appcontroller.cpp)
  version: () => getText("app/version"),
  webapiVersion: () => getText("app/webapiVersion"),
  defaultSavePath: () => getText("app/defaultSavePath"),

  // sync (synccontroller.cpp)
  maindata: (rid: number) =>
    get("sync/maindata", maindataResponseSchema, { rid }, { signal: AbortSignal.timeout(POLL_TIMEOUT) }),
  torrentPeers: (hash: string, rid: number) => get("sync/torrentPeers", torrentPeersResponseSchema, { hash, rid }),

  // torrents (torrentscontroller.cpp)
  properties: (hash: string) => get("torrents/properties", propertiesSchema, { hash }),
  files: (hash: string) => get("torrents/files", filesSchema, { hash }),
  trackers: (hash: string) => get("torrents/trackers", trackersSchema, { hash }),
  webseeds: (hash: string) => get("torrents/webseeds", webseedsSchema, { hash }),
  /** How many peers have each piece. */
  pieceAvailability: (hash: string) => get("torrents/pieceAvailability", pieceStatesSchema, { hash }),
  pieceStates: (hash: string) => get("torrents/pieceStates", pieceStatesSchema, { hash }),

  start: (list: string[]) => post("torrents/start", { hashes: hashes(list) }),
  stop: (list: string[]) => post("torrents/stop", { hashes: hashes(list) }),
  setForceStart: (list: string[], value: boolean) => post("torrents/setForceStart", { hashes: hashes(list), value }),
  remove: (list: string[], deleteFiles: boolean) => post("torrents/delete", { hashes: hashes(list), deleteFiles }),
  recheck: (list: string[]) => post("torrents/recheck", { hashes: hashes(list) }),
  reannounce: (list: string[]) => post("torrents/reannounce", { hashes: hashes(list) }),
  setCategory: (list: string[], category: string) => post("torrents/setCategory", { hashes: hashes(list), category }),
  addTags: (list: string[], tags: string[]) => post("torrents/addTags", { hashes: hashes(list), tags: tags.join(",") }),
  removeTags: (list: string[], tags: string[]) =>
    post("torrents/removeTags", { hashes: hashes(list), tags: tags.join(",") }),
  /** An empty comment removes it. */
  setComment: (list: string[], comment: string) => post("torrents/setComment", { hashes: hashes(list), comment }),
  setAutoManagement: (list: string[], enable: boolean) =>
    post("torrents/setAutoManagement", { hashes: hashes(list), enable }),
  toggleSequentialDownload: (list: string[]) => post("torrents/toggleSequentialDownload", { hashes: hashes(list) }),
  toggleFirstLastPiecePrio: (list: string[]) => post("torrents/toggleFirstLastPiecePrio", { hashes: hashes(list) }),
  setSuperSeeding: (list: string[], value: boolean) =>
    post("torrents/setSuperSeeding", { hashes: hashes(list), value }),
  setLocation: (list: string[], location: string) => post("torrents/setLocation", { hashes: hashes(list), location }),
  rename: (hash: string, name: string) => post("torrents/rename", { hash, name }),
  topPrio: (list: string[]) => post("torrents/topPrio", { hashes: hashes(list) }),
  increasePrio: (list: string[]) => post("torrents/increasePrio", { hashes: hashes(list) }),
  decreasePrio: (list: string[]) => post("torrents/decreasePrio", { hashes: hashes(list) }),
  bottomPrio: (list: string[]) => post("torrents/bottomPrio", { hashes: hashes(list) }),
  /** A finished file of the torrent, by index (downloadFileAction; 409 while not complete). */
  fileDownloadUrl: (hash: string, index: number) => `${base}torrents/downloadFile?${toSearch({ hash, file: index })}`,
  /** The .torrent of a magnet link once its metadata is in (saveMetadataAction). */
  saveMetadataUrl: (source: string) => `${base}torrents/saveMetadata?${toSearch({ source: encoded(source) })}`,
  exportUrl: (hash: string) => `${base}torrents/export?${toSearch({ hash })}`,

  /** Several file ids are joined with "|" (filePrioAction). */
  setFilePriority: (hash: string, ids: number[], priority: number) =>
    post("torrents/filePrio", { hash, id: ids.join("|"), priority }),

  addTrackers: (hash: string, urls: string[]) => post("torrents/addTrackers", { hash, urls: urls.join("\n") }),
  /** `url` was called origUrl before 5.2. */
  editTracker: (hash: string, url: string, newUrl: string) =>
    post("torrents/editTracker", { hash, url, origUrl: url, newUrl }),
  /**
   * Several hashes are joined with "|" (since 5.2). From 5.1 on the URLs are decoded once more on
   * arrival, 5.0 takes them as they are (removeTrackersAction): `decoded` says which it is.
   */
  removeTrackers: (hash: string, urls: string[], decoded: boolean) =>
    post("torrents/removeTrackers", {
      hash,
      urls: urls.map((u) => (decoded ? u.replace(/[%|]/g, encodeURIComponent) : u)).join("|"),
    }),
  addWebSeeds: (hash: string, urls: string[]) =>
    post("torrents/addWebSeeds", { hash, urls: urls.map(encodedUrl).join("|") }),
  editWebSeed: (hash: string, origUrl: string, newUrl: string) =>
    post("torrents/editWebSeed", { hash, origUrl: encodedUrl(origUrl), newUrl: encodedUrl(newUrl) }),
  removeWebSeeds: (hash: string, urls: string[]) =>
    post("torrents/removeWebSeeds", { hash, urls: urls.map(encodedUrl).join("|") }),
  addPeers: (list: string[], peers: string[]) =>
    post("torrents/addPeers", { hashes: hashes(list), peers: peers.join("|") }),

  /** Per torrent, bytes per second; 0 is unlimited. */
  setDownloadLimit: (list: string[], limit: number) =>
    post("torrents/setDownloadLimit", { hashes: hashes(list), limit }),
  setUploadLimit: (list: string[], limit: number) => post("torrents/setUploadLimit", { hashes: hashes(list), limit }),
  setShareLimits: (list: string[], limits: ShareLimits) =>
    post("torrents/setShareLimits", { hashes: hashes(list), ...limits }),

  createCategory: (category: string, options: CategoryOptions) =>
    post("torrents/createCategory", { category, ...categoryParams(options) }),
  editCategory: (category: string, options: CategoryOptions) =>
    post("torrents/editCategory", { category, ...categoryParams(options) }),
  /** Several categories are joined with a line break (removeCategoriesAction). */
  removeCategories: (categories: string[]) => post("torrents/removeCategories", { categories: categories.join("\n") }),
  createTags: (tags: string[]) => post("torrents/createTags", { tags: tags.join(",") }),
  deleteTags: (tags: string[]) => post("torrents/deleteTags", { tags: tags.join(",") }),

  renameFile: (hash: string, oldPath: string, newPath: string) =>
    post("torrents/renameFile", { hash, oldPath, newPath }),
  renameFolder: (hash: string, oldPath: string, newPath: string) =>
    post("torrents/renameFolder", { hash, oldPath, newPath }),

  /**
   * Metadata of a magnet link or hash before adding. qBittorrent answers 202 with the hashes
   * while it is still fetching, then 200 with the file list (fetchMetadataAction).
   */
  fetchMetadata: async (source: string, downloader?: string) => {
    const body = toSearch({ source: encoded(source), downloader });
    const res = await request("torrents/fetchMetadata", { method: "POST", body });
    return { ready: res.status === 200, info: torrentInfoSchema.parse(await res.json()) };
  },
  /** Metadata of .torrent files, one result per file (parseMetadataAction). */
  parseMetadata: async (files: File[]) => {
    const form = new FormData();
    for (const file of files) form.append("torrents", file, file.name);
    const res = await request("torrents/parseMetadata", { method: "POST", body: form });
    return z.array(torrentInfoSchema).parse(await res.json());
  },

  // search (searchcontroller.cpp); qBittorrent answers 409 when Python is missing
  searchStart: async (pattern: string, category: string, plugins: string[] | "enabled" | "all") => {
    const body = toSearch({ pattern, category, plugins: Array.isArray(plugins) ? plugins.join("|") : plugins });
    const res = await request("search/start", { method: "POST", body });
    return z.looseObject({ id: z.number() }).parse(await res.json()).id;
  },
  searchStop: (id: number) => post("search/stop", { id }),
  searchDelete: (id: number) => post("search/delete", { id }),
  /** Results from `offset` on, so polling only fetches the new ones. */
  searchResults: (id: number, offset: number) => get("search/results", searchResultsSchema, { id, offset }),
  searchPlugins: () => get("search/plugins", searchPluginsSchema),
  /** URLs or local paths of plugin files, joined with "|". */
  installSearchPlugins: (sources: string[]) => post("search/installPlugin", { sources: sources.join("|") }),
  uninstallSearchPlugins: (names: string[]) => post("search/uninstallPlugin", { names: names.join("|") }),
  enableSearchPlugins: (names: string[], enable: boolean) =>
    post("search/enablePlugin", { names: names.join("|"), enable }),
  updateSearchPlugins: () => post("search/updatePlugins"),

  // rss (rsscontroller.cpp); items are addressed by their path, folders joined with "\\"
  rssItems: () => get("rss/items", rssTreeSchema, { withData: true }),
  rssAddFeed: (url: string, path: string) => post("rss/addFeed", { url, path }),
  rssAddFolder: (path: string) => post("rss/addFolder", { path }),
  rssSetFeedUrl: (path: string, url: string) => post("rss/setFeedURL", { path, url }),
  /** Seconds; 0 takes the interval from the settings. */
  rssSetFeedInterval: (path: string, refreshInterval: number) =>
    post("rss/setFeedRefreshInterval", { path, refreshInterval }),
  rssRemoveItem: (path: string) => post("rss/removeItem", { path }),
  rssMoveItem: (itemPath: string, destPath: string) => post("rss/moveItem", { itemPath, destPath }),
  rssRefreshItem: (itemPath: string) => post("rss/refreshItem", { itemPath }),
  /** Without articleId the whole feed or folder is marked as read. */
  rssMarkAsRead: (itemPath: string, articleId?: string) => post("rss/markAsRead", { itemPath, articleId }),
  rssRules: () => get("rss/rules", rssRulesSchema),
  rssSetRule: (ruleName: string, rule: Partial<RssRule>) =>
    post("rss/setRule", { ruleName, ruleDef: JSON.stringify(rule) }),
  rssRenameRule: (ruleName: string, newRuleName: string) => post("rss/renameRule", { ruleName, newRuleName }),
  rssRemoveRule: (ruleName: string) => post("rss/removeRule", { ruleName }),
  rssMatchingArticles: (ruleName: string) => query("rss/matchingArticles", matchingArticlesSchema, { ruleName }),

  // transfer (transfercontroller.cpp)
  banPeers: (peers: string[]) => post("transfer/banPeers", { peers: peers.join("|") }),
  toggleSpeedLimitsMode: () => post("transfer/toggleSpeedLimitsMode"),
  pauseSession: () => post("transfer/pauseSession"),
  resumeSession: () => post("transfer/resumeSession"),

  // app (appcontroller.cpp): preferences are sent as one JSON object
  speedPreferences: () => get("app/preferences", speedPreferencesSchema),
  /** Only the given fields change; the others stay as they are (setPreferencesAction). */
  setPreferences: (prefs: SpeedPreferences | Record<string, unknown>) =>
    post("app/setPreferences", { json: JSON.stringify(prefs) }),
  /** Every field of app/preferences, untyped: src/lib/preferences describes them. */
  preferences: () => get("app/preferences", z.record(z.string(), z.unknown())),
  networkInterfaces: () =>
    get("app/networkInterfaceList", z.array(z.looseObject({ name: z.string(), value: z.string() }))),
  networkAddresses: (iface: string) => get("app/networkInterfaceAddressList", z.array(z.string()), { iface }),

  /** Folders (and files) in a folder on qBittorrent's machine, as full paths. */
  directoryContent: (dirPath: string, mode: "dirs" | "all" = "dirs") =>
    query("app/getDirectoryContent", z.array(z.string()), { dirPath, mode }),
  /** Free bytes at a path; negative when qBittorrent can't tell. */
  freeSpaceAt: async (path: string) => Number(await post("app/getFreeSpaceAtPath", { path })),
  /** A new key for programs; the old one stops working (rotateAPIKeyAction). */
  rotateApiKey: async () => {
    const res = await request("app/rotateAPIKey", { method: "POST" });
    return z.looseObject({ apiKey: z.string() }).parse(await res.json()).apiKey;
  },
  deleteApiKey: () => post("app/deleteAPIKey"),
  /** qBittorrent sends it with the saved mail settings; errors go to its log. */
  sendTestEmail: () => post("app/sendTestEmail"),
  buildInfo: () => get("app/buildInfo", buildInfoSchema),
  processInfo: () => get("app/processInfo", z.looseObject({ launch_time: z.number() })),
  /** qBittorrent answers, then quits 100 ms later (shutdownAction). */
  shutdown: () => post("app/shutdown"),
  cookies: () => get("app/cookies", cookiesSchema),
  /** Replaces all cookies (setCookiesAction); without expirationDate a cookie ends with the session. */
  setCookies: (cookies: Cookie[]) => post("app/setCookies", { cookies: JSON.stringify(cookies) }),

  // clientdata (clientdatacontroller.cpp): a store for WebUIs, by key. Each
  // setting has its own key, because storing leaves the keys alone that are not sent
  loadClientData: async (keys: string[]): Promise<Record<string, unknown>> => {
    const params = { keys: JSON.stringify(keys.map((key) => CLIENT_DATA + key)) };
    const stored = await get("clientdata/load", z.record(z.string(), z.unknown()), params);
    return Object.fromEntries(Object.entries(stored).map(([key, value]) => [key.slice(CLIENT_DATA.length), value]));
  },
  /** `keepalive`: a change right before the page closes still arrives. */
  storeClientData: async (value: object) => {
    const data = Object.fromEntries(Object.entries(value).map(([key, v]) => [CLIENT_DATA + key, v]));
    const body = toSearch({ data: JSON.stringify(data) });
    await request("clientdata/store", { method: "POST", body, keepalive: true });
  },

  // log (logcontroller.cpp): only messages after last_known_id
  logMain: (lastKnownId: number) => get("log/main", logMessagesSchema, { last_known_id: lastKnownId }),
  logPeers: (lastKnownId: number) => get("log/peers", logPeersSchema, { last_known_id: lastKnownId }),

  // torrent creator (torrentcreatorcontroller.cpp)
  createTorrent: async (options: CreateTorrentOptions) => {
    const { trackers, urlSeeds, ...rest } = options;
    // one URL per line, empty lines start a new tracker tier; joined with "|" (createtorrent.html)
    const urls = (list?: string[]) => list?.map(encodeURIComponent).join("|");
    const body = toSearch({ ...rest, trackers: urls(trackers), urlSeeds: urls(urlSeeds) });
    const res = await request("torrentcreator/addTask", { method: "POST", body });
    return z.looseObject({ taskID: z.string() }).parse(await res.json()).taskID;
  },
  creatorTasks: () => get("torrentcreator/status", creatorTasksSchema),
  creatorFileUrl: (taskID: string) => `${base}torrentcreator/torrentFile?${toSearch({ taskID })}`,
  deleteCreatorTask: (taskID: string) => post("torrentcreator/deleteTask", { taskID }),

  add: async (options: AddTorrentOptions) => {
    const form = new FormData();
    const { urls, files, tags, filePriorities, ...rest } = options;
    if (filePriorities?.length) form.set("filePriorities", filePriorities.join(","));
    if (urls?.length) form.set("urls", urls.join("\n"));
    for (const file of files ?? []) form.append("torrents", file, file.name);
    if (tags?.length) form.set("tags", tags.join(","));
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined && value !== "") form.set(key, String(value));
    }
    // its name before 5.3 (addAction at release-5.2.0)
    if (options.seedMode) form.set("skip_checking", "true");
    const body = await post("torrents/add", form);
    // before 5.2 an error is a 200 with this text (addAction at release-5.1.0)
    if (body.trim() === "Fails.") throw new ApiError(409, body);
    return addResult(body);
  },
};
