import { Link, useNavigate } from "@tanstack/react-router";
import { MagnetIcon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useFeatures } from "@/lib/features";
import { canOpenMagnets, registerMagnetLinks } from "@/lib/magnet-links";
import { type Theme, useTheme } from "@/lib/theme";
import { type Density, defaultColumns, preferencesStore, toggleColumn, usePreferences } from "@/lib/ui-preferences";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";
import { getLocale, locales, setLocale } from "@/paraglide/runtime.js";
import { Route, settingsSections as sections } from "@/routes/settings";
import { PageHeader } from "./page-header";
import { CookiesSection } from "./settings/cookies-section";
import { LogSection } from "./settings/log-section";
import {
  AllOptionsSection,
  ConnectionSection,
  DownloadsSection,
  SaveBar,
  SearchRssSection,
  SeedingSection,
  SpeedSection,
} from "./settings/pref-sections";
import { SystemSection } from "./settings/system-section";

const optionalColumns: [string, () => string][] = [
  ["status", m.col_status],
  ["progress", m.col_progress],
  ["speed", m.col_speed],
  ["eta", m.col_eta],
  ["ratio", m.col_ratio],
  ["size", m.col_size],
  ["completed", m.col_completed],
  ["dlspeed", m.col_dlspeed],
  ["upspeed", m.col_upspeed],
  ["seeds", m.col_seeds],
  ["peers", m.col_peers],
  ["category", m.col_category],
  ["tags", m.col_tags],
  ["added_on", m.col_added_on],
  ["completion_on", m.col_completion_on],
  ["save_path", m.col_save_path],
  ["tracker", m.col_tracker],
  ["downloaded", m.col_downloaded],
  ["uploaded", m.col_uploaded],
  ["availability", m.col_availability],
  ["priority", m.col_queue],
  ["time_active", m.col_time_active],
  ["dl_limit", m.col_dl_limit],
  ["up_limit", m.col_up_limit],
  ["last_activity", m.col_last_activity],
  ["total_size", m.col_total_size],
  ["amount_left", m.col_amount_left],
  ["downloaded_session", m.col_downloaded_session],
  ["uploaded_session", m.col_uploaded_session],
  ["popularity", m.col_popularity],
  ["max_ratio", m.col_max_ratio],
  ["seen_complete", m.col_seen_complete],
  ["reannounce", m.col_reannounce],
  ["private", m.col_private],
  ["creation_date", m.col_creation_date],
  ["download_path", m.col_download_path],
  ["infohash_v1", m.col_infohash_v1],
  ["infohash_v2", m.col_infohash_v2],
];

function Choice({ value, label, hint }: { value: string; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2.5">
      <RadioGroupItem id={id} value={value} className="mt-0.5" />
      <Label htmlFor={id} className="flex flex-col items-start gap-1 font-normal">
        <span>{label}</span>
        {hint && <span className="text-muted-foreground text-sm">{hint}</span>}
      </Label>
    </div>
  );
}

function sectionTitle(id: (typeof sections)[number]): string {
  switch (id) {
    case "downloads":
      return m.prefs_section_downloads();
    case "speed":
      return m.prefs_section_speed();
    case "seeding":
      return m.prefs_seeding();
    case "connection":
      return m.prefs_section_connection();
    case "search":
      return m.settings_search();
    case "ui":
      return m.settings_ui();
    case "log":
      return m.log_title();
    case "cookies":
      return m.cookies_title();
    case "system":
      return m.system_title();
    case "all":
      return m.prefs_all();
  }
}

/**
 * Settings (docs/mockup/Einstellungen.dc.html): simple sections with plain words for the
 * common qBittorrent options, Schwarm's own "Oberfläche", and "Alle Optionen" with every field
 * of app/preferences. Changes are collected and saved together (src/lib/preferences/draft.ts).
 */
export function SettingsPage() {
  const { section = "downloads" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const has = useFeatures();
  const shown = sections.filter((id) => id !== "cookies" || has("cookies"));
  const title = sectionTitle(section);
  const go = (id: (typeof sections)[number]) => ({ section: id === "downloads" ? undefined : id });

  return (
    <>
      <PageHeader
        crumbs={[m.nav_settings(), title]}
        title={m.nav_settings()}
        phoneExtra={
          <Select value={section} onValueChange={(v) => navigate({ search: go(v as (typeof sections)[number]) })}>
            <SelectTrigger className="h-11 w-full" aria-label={m.settings_sections()}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {shown.map((id) => (
                <SelectItem key={id} value={id}>
                  {sectionTitle(id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <main className="flex flex-col gap-6 px-4 py-5 md:px-10 md:py-8">
        <div className="hidden flex-col gap-1 md:flex">
          <h1 className="font-semibold text-2xl tracking-tight">{m.nav_settings()}</h1>
          <p className="text-muted-foreground">{m.settings_intro()}</p>
        </div>
        <Separator className="hidden md:block" />
        <div className="flex flex-wrap items-start gap-12">
          <nav aria-label={m.settings_sections()} className="sticky top-[76px] hidden w-[200px] flex-col gap-1 md:flex">
            {shown.map((id) => (
              <Link
                key={id}
                to="/settings"
                search={go(id)}
                aria-current={section === id ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center rounded-md px-3 text-sm hover:bg-muted",
                  section === id && "bg-muted font-medium",
                  id === "all" && section !== id && "text-muted-foreground",
                )}
              >
                {sectionTitle(id)}
              </Link>
            ))}
          </nav>
          {section === "downloads" && <DownloadsSection />}
          {section === "speed" && <SpeedSection />}
          {section === "seeding" && <SeedingSection />}
          {section === "connection" && <ConnectionSection />}
          {section === "search" && <SearchRssSection />}
          {section === "ui" && <UiSection />}
          {section === "log" && <LogSection />}
          {section === "cookies" && <CookiesSection />}
          {section === "system" && <SystemSection />}
          {section === "all" && <AllOptionsSection />}
        </div>
      </main>
      <SaveBar />
    </>
  );
}

/** Schwarm's own options, stored in the browser and in qBittorrent (src/lib/synced-settings.ts). */
function UiSection() {
  const { theme, setTheme } = useTheme();
  const prefs = usePreferences();
  const has = useFeatures();
  const locale = getLocale();

  return (
    <form className="flex max-w-[640px] flex-[999_1_420px] flex-col gap-6" onSubmit={(e) => e.preventDefault()}>
      <div className="flex flex-col gap-1">
        <h2 className="font-medium text-lg">{m.settings_ui()}</h2>
        <p className="text-muted-foreground">{has("clientData") ? m.settings_ui_text() : m.settings_ui_text_local()}</p>
      </div>
      <Separator />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-medium text-sm">{m.appearance()}</legend>
        <RadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)} className="gap-3">
          <Choice value="light" label={m.theme_light()} />
          <Choice value="dark" label={m.theme_dark()} />
          <Choice value="system" label={m.theme_system()} hint={m.theme_system_hint()} />
        </RadioGroup>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="language">{m.language()}</Label>
        <Select value={locale} onValueChange={(v) => setLocale(v as (typeof locales)[number])}>
          <SelectTrigger id="language" className="w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {locales.map((l) => (
              <SelectItem key={l} value={l}>
                {l === "de" ? "Deutsch" : "English"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground text-sm">{m.language_hint()}</span>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-medium text-sm">{m.density()}</legend>
        <RadioGroup
          value={prefs.density}
          onValueChange={(v) => preferencesStore.set((p) => ({ ...p, density: v as Density }))}
          className="gap-3"
        >
          <Choice value="comfortable" label={m.density_comfortable()} />
          <Choice value="compact" label={m.density_compact()} hint={m.density_compact_hint()} />
        </RadioGroup>
      </fieldset>

      <BrowserOptions />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-medium text-sm">{m.columns()}</legend>
        <p className="mb-2 text-muted-foreground text-sm">{m.columns_hint()}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {optionalColumns.map(([id, label]) => (
            <ColumnToggle
              key={id}
              label={label()}
              checked={prefs.columns.includes(id)}
              onChange={(v) => toggleColumn(id, v)}
            />
          ))}
        </div>
        <button
          type="button"
          className="mt-1 self-start text-muted-foreground text-sm underline-offset-4 hover:underline"
          onClick={() => preferencesStore.set((p) => ({ ...p, columns: defaultColumns }))}
        >
          {m.columns_reset()}
        </button>
      </fieldset>
    </form>
  );
}

/** What Schwarm does outside of its page: the title of the tab and notifications. */
function BrowserOptions() {
  const prefs = usePreferences();
  const id = useId();
  const supported = "Notification" in window && window.isSecureContext;
  const [permission, setPermission] = useState(supported ? Notification.permission : "default");
  const setNotify = async (on: boolean) => {
    preferencesStore.set((p) => ({ ...p, notifyFinished: on }));
    if (on && supported) setPermission(await Notification.requestPermission());
  };
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 font-medium text-sm">{m.browser_title()}</legend>
      <div className="flex items-center gap-3">
        <Switch
          id={`${id}-title`}
          checked={prefs.titleSpeed}
          onCheckedChange={(v) => preferencesStore.set((p) => ({ ...p, titleSpeed: v }))}
        />
        <Label htmlFor={`${id}-title`} className="font-normal">
          {m.browser_speed_title()}
        </Label>
      </div>
      <div className="flex items-start gap-3">
        <Switch id={`${id}-notify`} checked={prefs.notifyFinished} onCheckedChange={setNotify} />
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-notify`} className="font-normal">
            {m.browser_notify()}
          </Label>
          <span className="text-muted-foreground text-sm">
            {!supported
              ? m.browser_notify_insecure()
              : prefs.notifyFinished && permission === "denied"
                ? m.browser_notify_denied()
                : m.browser_notify_hint()}
          </span>
        </div>
      </div>
      <div className="flex flex-col items-start gap-2">
        <span className="text-sm">{m.browser_magnet()}</span>
        <span className="text-muted-foreground text-sm">
          {canOpenMagnets() ? m.browser_magnet_hint() : m.browser_magnet_insecure()}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canOpenMagnets()}
          onClick={() => {
            registerMagnetLinks();
            toast.info(m.toast_magnet());
          }}
        >
          <MagnetIcon /> {m.browser_magnet_button()}
        </Button>
      </div>
    </fieldset>
  );
}

function ColumnToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
