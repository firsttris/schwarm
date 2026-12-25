import { m } from "@/paraglide/messages.js";
import { field } from ".";

/**
 * What the unsaved changes to app/preferences need before they go out: partner fields, checks
 * and the question before the access to this page changes. While a field holds something that
 * can't be saved, its draft value is what was typed (text in a number field, the rows of
 * monitored folders), so nothing half typed is ever sent.
 */
export type Changes = Readonly<Record<string, unknown>>;

/**
 * Fields that setPreferencesAction (appcontroller.cpp) reads together: one half of the schedule's
 * time is ignored, and a share limit needs its switch and its value.
 */
const partners = [
  ["schedule_from_hour", "schedule_from_min"],
  ["schedule_to_hour", "schedule_to_min"],
  ["max_ratio_enabled", "max_ratio"],
  ["max_seeding_time_enabled", "max_seeding_time"],
  ["max_inactive_seeding_time_enabled", "max_inactive_seeding_time"],
  ["random_port", "listen_port"],
] as const;

/** The changes and what has to go with them. */
export function withPartners(changes: Changes, server: Changes | undefined): Record<string, unknown> {
  const out = { ...changes };
  for (const pair of partners) {
    if (!pair.some((key) => key in changes)) continue;
    for (const key of pair) if (!(key in out) && server && key in server) out[key] = server[key];
  }
  // setPreferencesAction takes the random port first: typing a port ends it
  if ("listen_port" in changes && changes.random_port !== true) delete out.random_port;
  return out;
}

/** Values the stock WebUI starts with when a limit is switched on (preferences.html). */
const limits: Record<string, { value: string; start: number }> = {
  max_ratio_enabled: { value: "max_ratio", start: 1 },
  max_seeding_time_enabled: { value: "max_seeding_time", start: 1440 },
  max_inactive_seeding_time_enabled: { value: "max_inactive_seeding_time", start: 1440 },
};
/** The switch a limit's value depends on: without it qBittorrent keeps no value. */
export const limitSwitch = new Map(Object.entries(limits).map(([key, l]) => [l.value, key]));

/** Changes one field; back at the value qBittorrent has, it is no change any more. */
export function changeField(changes: Changes, server: Changes | undefined, key: string, next: unknown): Changes {
  const copy: Record<string, unknown> = { ...changes };
  const put = (k: string, value: unknown) => {
    const same = field(k).writeOnly ? value === "" : JSON.stringify(server?.[k]) === JSON.stringify(value);
    if (same) delete copy[k];
    else copy[k] = value;
  };
  put(key, next);
  const limit = limits[key];
  if (limit && next === true && !(Number(copy[limit.value] ?? server?.[limit.value]) >= 0)) {
    put(limit.value, limit.start);
  } else if (limit && next === false) delete copy[limit.value];
  // port 0 is the random one (preferencesAction), so each follows the other; 6881 is the usual fixed port
  if (key === "listen_port") put("random_port", next === 0);
  if (key === "random_port" && next === true) delete copy.listen_port;
  if (key === "random_port" && next === false && !(copy.listen_port ?? server?.listen_port)) put("listen_port", 6881);
  return copy;
}

/** After saving: what was sent is done, what was changed meanwhile stays. */
export function withoutSent(changes: Changes, sent: Changes): Changes {
  return Object.fromEntries(Object.entries(changes).filter(([key, value]) => !(key in sent) || sent[key] !== value));
}

function range(key: string, unit: string | undefined): [number, number] | undefined {
  switch (unit) {
    case "port":
      return [key === "web_ui_port" ? 1 : 0, 65535];
    case "hour":
      return [0, 23];
    case "minute":
      return [0, 59];
    default:
      return undefined;
  }
}

/** Why a value can't be saved, or undefined. */
export function problemOf(key: string, value: unknown): string | undefined {
  const f = field(key);
  if (f.type === "number") {
    const limits = range(key, f.unit);
    const valid =
      typeof value === "number" && Number.isFinite(value) && (f.unit === "ratio" || Number.isInteger(value));
    if (limits && (!valid || value < limits[0] || value > limits[1])) {
      return m.prefs_invalid_range({ min: limits[0], max: limits[1] });
    }
    if (!valid) return m.prefs_invalid_number();
    if (limitSwitch.has(key) && value < 0) return m.prefs_invalid_negative();
  }
  if (f.type === "scan" && Array.isArray(value)) return m.prefs_invalid_folders();
  // qBittorrent refuses these after it has taken over a part of the other changes
  if (key === "web_ui_password" && String(value).length < 6) return m.prefs_invalid_password();
  if (key === "web_ui_username" && (String(value).length < 3 || String(value).includes(":"))) {
    return m.prefs_invalid_username();
  }
  return undefined;
}

export function problemsOf(changes: Changes): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(changes)) {
    const problem = problemOf(key, value);
    if (problem) out.set(key, problem);
  }
  return out;
}

/** Settings that can make this page unreachable or replace it. */
const accessKeys = [
  "web_ui_address",
  "web_ui_port",
  "use_https",
  "web_ui_https_cert_path",
  "web_ui_https_key_path",
  "bypass_local_auth",
  "bypass_auth_subnet_whitelist_enabled",
  "bypass_auth_subnet_whitelist",
  "web_ui_host_header_validation_enabled",
  "web_ui_domain_list",
  "alternative_webui_enabled",
  "alternative_webui_path",
];

/** The address of this page after the change, when the browser talks to qBittorrent's own port. */
function newAddress(changes: Changes, server: Changes | undefined, page: URL): string | undefined {
  if (!("web_ui_port" in changes) && !("use_https" in changes)) return undefined;
  const port = page.port || (page.protocol === "https:" ? "443" : "80");
  if (port !== String(server?.web_ui_port) || (page.protocol === "https:") !== (server?.use_https === true)) {
    return undefined;
  }
  const https = (changes.use_https ?? server?.use_https) === true;
  return `${https ? "https" : "http"}://${page.hostname}:${changes.web_ui_port ?? server?.web_ui_port}`;
}

/** What to ask before saving, when the changes touch the access to this page. */
export function accessWarning(changes: Changes, server: Changes | undefined, page: URL): string | undefined {
  const touched = accessKeys.filter((key) => key in changes);
  if (!touched.length) return undefined;
  const text = (value: unknown) =>
    typeof value === "boolean" ? (value ? m.yes() : m.no()) : String(value ?? "").replaceAll("\n", ", ") || "–";
  const list = touched.map((key) => `${field(key).label()}: ${text(server?.[key])} → ${text(changes[key])}`);
  const parts = [m.prefs_access_text({ changes: list.join("; ") })];
  const address = newAddress(changes, server, page);
  if (address) parts.push(m.prefs_access_address({ url: address }));
  if (changes.alternative_webui_enabled === false) parts.push(m.prefs_access_original());
  return parts.join(" ");
}
