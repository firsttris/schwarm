import {
  NO_LIMIT,
  type ShareLimitAction,
  type ShareLimitsMode,
  shareLimitActions,
  USE_GLOBAL_LIMIT,
} from "@/api/schemas";

/** The share limits of a torrent or a category, as qBittorrent takes them. */
export interface ShareLimits {
  /** -2 global, -1 none, otherwise the ratio. */
  ratioLimit: number;
  /** Minutes; -2 global, -1 none. */
  seedingTimeLimit: number;
  inactiveSeedingTimeLimit: number;
  shareLimitAction: ShareLimitAction;
  shareLimitsMode: ShareLimitsMode;
}

export type ShareMode = "global" | "none" | "custom";

/** One limit in the form: the text, and what an unticked one means (-2 or -1). */
interface LimitField {
  on: boolean;
  text: string;
  off: number;
}

export interface ShareForm {
  mode: ShareMode;
  ratio: LimitField;
  time: LimitField;
  inactive: LimitField;
  action: ShareLimitAction;
  matchAll: boolean;
}

export const parseNumber = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : Number.NaN);

const field = (value: number, fallback: string): LimitField => ({
  on: value >= 0,
  text: value >= 0 ? String(Math.round(value * 100) / 100) : fallback,
  off: value < 0 ? value : NO_LIMIT,
});

/** Fills the form (shareratio.html of the stock WebUI: global, none or custom). */
export function shareFormFrom(limits: ShareLimits): ShareForm {
  const all = [limits.ratioLimit, limits.seedingTimeLimit, limits.inactiveSeedingTimeLimit];
  const is = (value: number) => all.every((v) => v === value);
  const mode: ShareMode = is(USE_GLOBAL_LIMIT) ? "global" : is(NO_LIMIT) ? "none" : "custom";
  const form: ShareForm = {
    mode,
    ratio: field(limits.ratioLimit, "2"),
    time: field(limits.seedingTimeLimit, "1440"),
    inactive: field(limits.inactiveSeedingTimeLimit, "60"),
    action: (shareLimitActions as readonly string[]).includes(limits.shareLimitAction)
      ? limits.shareLimitAction
      : "Default",
    matchAll: limits.shareLimitsMode === "MatchAll",
  };
  // Choosing "custom" next starts with a ratio, and unticked limits then mean "no limit"
  if (mode !== "custom") {
    form.ratio.on = true;
    for (const f of [form.ratio, form.time, form.inactive]) f.off = NO_LIMIT;
  }
  return form;
}

export function shareFormValid(form: ShareForm): boolean {
  return (
    form.mode !== "custom" || [form.ratio, form.time, form.inactive].every((f) => !f.on || parseNumber(f.text) >= 0)
  );
}

export function shareLimitsFrom(form: ShareForm): ShareLimits {
  if (form.mode !== "custom") {
    const value = form.mode === "global" ? USE_GLOBAL_LIMIT : NO_LIMIT;
    return {
      ratioLimit: value,
      seedingTimeLimit: value,
      inactiveSeedingTimeLimit: value,
      shareLimitAction: "Default",
      shareLimitsMode: "Default",
    };
  }
  const pick = (f: LimitField) => (f.on ? parseNumber(f.text) : f.off);
  return {
    ratioLimit: pick(form.ratio),
    seedingTimeLimit: Math.round(pick(form.time)),
    inactiveSeedingTimeLimit: Math.round(pick(form.inactive)),
    shareLimitAction: form.action,
    shareLimitsMode: form.matchAll ? "MatchAll" : "MatchAny",
  };
}

/** The value all items share, or undefined when they differ. */
export function common<T, V>(items: T[], pick: (item: T) => V): V | undefined {
  const [first, ...rest] = items.map(pick);
  return rest.every((v) => JSON.stringify(v) === JSON.stringify(first)) ? first : undefined;
}
