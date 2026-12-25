import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  CirclePlusIcon,
  LoaderCircleIcon,
  PuzzleIcon,
  SearchIcon,
  SquareIcon,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { ApiError, api } from "@/api/client";
import { authState, useMaindata, useRunAction } from "@/api/queries";
import type { SearchPlugin, SearchResult } from "@/api/schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useIsMobile } from "@/hooks/use-mobile";
import { openAddDialog } from "@/lib/add-dialog";
import { formatBytes, formatNumber } from "@/lib/format";
import { chosenSources, sourceCategories, toggleSource } from "@/lib/search-sources";
import { createMemoryStore, createStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";
import { PageHeader } from "../page-header";
import { FacetedFilter } from "../torrents/faceted-filter";
import { SearchResults, type SortKey } from "./search-results";

/** The running or last search; kept while the user visits other pages. */
interface SearchState {
  id?: number;
  pattern: string;
  category: string;
  error?: "python" | "busy" | "failed";
}
const searchStore = createMemoryStore<SearchState>({ pattern: "", category: "all" });

/** The plugins to search with, kept in the browser; empty means every enabled one. */
const sourcesStore = createStore<{ plugins: string[] }>("search-sources", { plugins: [] });

interface Accumulated {
  status: string;
  results: SearchResult[];
}

/** qBittorrent does not know the search any more (searchcontroller.cpp). */
const isGone = (error: unknown) => error instanceof ApiError && error.status === 404;

/** Why a search did not start: both reasons are a 409 with a text (startAction). */
function startError(error: unknown): SearchState["error"] {
  if (!(error instanceof ApiError) || error.status !== 409) return "failed";
  return /python/i.test(error.message) ? "python" : /concurrent/i.test(error.message) ? "busy" : "failed";
}

/** search/results is fetched from the last offset, every second while the search runs. */
function useSearchResults(id: number | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["search", id],
    queryFn: async (): Promise<Accumulated> => {
      const prev = queryClient.getQueryData<Accumulated>(["search", id]);
      try {
        const res = await api.searchResults(id!, prev?.results.length ?? 0);
        return { status: res.status, results: [...(prev?.results ?? []), ...res.results] };
      } catch (error) {
        // the search is gone, e.g. after a restart of qBittorrent: what was found stays
        if (isGone(error)) return { status: "Stopped", results: prev?.results ?? [] };
        throw error;
      }
    },
    enabled: id !== undefined,
    refetchInterval: (q) => (q.state.data?.status === "Stopped" ? false : 1000),
    structuralSharing: false,
    gcTime: Number.POSITIVE_INFINITY,
  });
}

export function useSearchPlugins() {
  return useQuery({ queryKey: ["searchPlugins"], queryFn: api.searchPlugins, staleTime: 30_000 });
}

/** Mind. Seeds and size range, client-side filters of the results. */
function NumberFilter({
  title,
  value,
  onChange,
  presets,
  format,
}: {
  title: string;
  value: number;
  onChange: (v: number) => void;
  presets: number[];
  format: (v: number) => string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="border-dashed">
          <CirclePlusIcon />
          {title}
          {value > 0 && (
            <>
              <Separator orientation="vertical" className="mx-0.5 data-[orientation=vertical]:h-4" />
              <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                {format(value)}
              </Badge>
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-1" align="start">
        {[0, ...presets].map((p) => (
          <button
            key={p}
            type="button"
            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            onClick={() => onChange(p)}
          >
            <CheckIcon className={cn("size-4", value !== p && "invisible")} aria-hidden />
            {p === 0 ? m.search_filter_any() : format(p)}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Which plugins to search with: every enabled one, or a choice of them. The choice is
 * kept in the browser; when the popover closes on a changed choice, the shown search runs
 * again with it (as a changed category does).
 */
function SourcePicker({
  enabled,
  chosen,
  onClose,
}: {
  enabled: SearchPlugin[];
  chosen: string[];
  onClose: (chosen: string[]) => void;
}) {
  const [opened, setOpened] = useState<string[] | null>(null);
  const label =
    chosen.length === 0
      ? m.search_all_sources()
      : chosen.length === 1
        ? (enabled.find((p) => p.name === chosen[0])?.fullName ?? chosen[0])
        : m.search_sources_n({ n: chosen.length });
  const set = (plugins: string[]) => sourcesStore.set({ plugins });
  return (
    <Popover
      open={opened !== null}
      onOpenChange={(open) => {
        if (open) setOpened(chosen);
        else {
          if (opened && opened.join("|") !== chosen.join("|")) onClose(chosen);
          setOpened(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-w-0 flex-1 justify-between px-3 font-normal md:w-44 md:flex-none"
          aria-label={m.search_sources_pick()}
          disabled={enabled.length === 0}
        >
          <span className="truncate">{label}</span>
          <ChevronDownIcon className="size-4 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandList>
            <CommandGroup>
              <CommandItem value="__all" onSelect={() => set([])}>
                <CheckIcon className={cn("size-4", chosen.length > 0 && "invisible")} aria-hidden />
                {m.search_all_sources()}
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              {enabled.map((p) => {
                const isChosen = chosen.includes(p.name);
                return (
                  <CommandItem
                    key={p.name}
                    value={p.name}
                    onSelect={() => set(toggleSource(chosen, p.name, enabled.length))}
                    aria-checked={isChosen}
                  >
                    <div
                      className={cn(
                        "flex size-4 items-center justify-center rounded-[4px] border",
                        isChosen
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input [&_svg]:invisible",
                      )}
                    >
                      <CheckIcon className="size-3.5 text-primary-foreground" />
                    </div>
                    <span className="truncate">{p.fullName}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The search page (docs/mockup/Suche.dc.html): search/start with the chosen plugins and
 * category, results polled with search/results, filtered by source, seeds and size, and
 * "Laden" opens the add dialog with the link and the plugin as downloader (as search.js).
 */
export function SearchPage() {
  const state = searchStore.use();
  const plugins = useSearchPlugins();
  const sources = sourcesStore.use();
  const results = useSearchResults(state.id);
  const { data: main } = useMaindata();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const run = useRunAction();
  const [pattern, setPattern] = useState(state.pattern);
  const [busy, setBusy] = useState(false);
  const [engineFilter, setEngineFilter] = useState<string[]>([]);
  const [minSeeds, setMinSeeds] = useState(0);
  const [maxSize, setMaxSize] = useState(0);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean } | null>({ key: "seeds", desc: true });

  const allPlugins: SearchPlugin[] = plugins.data ?? [];
  const enabled = allPlugins.filter((p) => p.enabled);
  const running = results.data?.status === "Running" || (state.id !== undefined && results.isPending);
  const chosen = chosenSources(sources.plugins, enabled);
  const categories = sourceCategories(enabled, chosen);

  const start = async (event?: FormEvent, override: { category?: string; plugins?: string[] } = {}) => {
    event?.preventDefault();
    const plugins = override.plugins ?? chosen;
    let category = override.category ?? state.category;
    // a category the chosen sources do not know would find nothing
    if (category !== "all" && !sourceCategories(enabled, plugins).some(([id]) => id === category)) category = "all";
    const next = { ...state, category, pattern: pattern.trim() };
    if (!next.pattern) return;
    setBusy(true);
    try {
      if (state.id !== undefined) {
        await api.searchDelete(state.id).catch(() => undefined);
        queryClient.removeQueries({ queryKey: ["search", state.id] });
      }
      const id = await api.searchStart(next.pattern, next.category, plugins.length ? plugins : "enabled");
      searchStore.set({ ...next, id, error: undefined });
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) authState.set(true);
      searchStore.set({
        ...next,
        id: undefined,
        error: startError(error),
      });
    } finally {
      setBusy(false);
    }
  };

  const stop = () => {
    const { id } = state;
    if (id === undefined) return;
    void run(
      () =>
        api.searchStop(id).catch((error) => {
          if (!isGone(error)) throw error;
        }),
      { invalidate: [["search", id]] },
    );
  };

  const inList = useMemo(() => {
    const names = new Set(Object.values(main?.torrents ?? {}).map((t) => t.name.toLowerCase()));
    const hashes = new Set(Object.keys(main?.torrents ?? {}));
    return (r: SearchResult) => {
      const hash = /btih:([0-9a-f]{40})/i.exec(r.fileUrl)?.[1]?.toLowerCase();
      return (hash !== undefined && hashes.has(hash)) || names.has(r.fileName.toLowerCase());
    };
  }, [main?.torrents]);

  const rows = useMemo(() => {
    const list = (results.data?.results ?? []).filter(
      (r) =>
        (!engineFilter.length || engineFilter.includes(r.engineName)) &&
        (minSeeds === 0 || r.nbSeeders >= minSeeds) &&
        (maxSize === 0 || (r.fileSize >= 0 && r.fileSize <= maxSize)),
    );
    if (!sort) return list;
    const value = (r: SearchResult): number | string =>
      sort.key === "name"
        ? r.fileName.toLowerCase()
        : sort.key === "size"
          ? r.fileSize
          : sort.key === "seeds"
            ? r.nbSeeders
            : sort.key === "peers"
              ? r.nbLeechers
              : sort.key === "engine"
                ? r.engineName
                : r.pubDate;
    return [...list].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      const c = typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
      return sort.desc ? -c : c;
    });
  }, [results.data, engineFilter, minSeeds, maxSize, sort]);

  const onSort = (key: SortKey) =>
    setSort((prev) =>
      prev?.key === key ? (prev.desc ? { key, desc: false } : null) : { key, desc: key !== "name" && key !== "engine" },
    );

  const download = (r: SearchResult) => {
    const plugin = allPlugins.find((p) => p.fullName === r.engineName || p.name === r.engineName);
    openAddDialog({ links: r.fileUrl, downloader: r.fileUrl.startsWith("magnet:") ? undefined : plugin?.name });
  };

  const engineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results.data?.results ?? []) counts.set(r.engineName, (counts.get(r.engineName) ?? 0) + 1);
    return [...counts.entries()].map(([value, count]) => ({ value, label: value, count }));
  }, [results.data]);

  const total = results.data?.results.length ?? 0;
  const GB = 1000 * 1000 * 1000;

  return (
    <>
      <PageHeader crumbs={[m.nav_search()]} title={m.nav_search()} />
      <main className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-5">
        <div className="hidden flex-col gap-1 md:flex">
          <h1 className="font-semibold text-2xl tracking-tight">{m.nav_search()}</h1>
          <p className="text-muted-foreground">{m.search_intro()}</p>
        </div>

        {plugins.isSuccess && allPlugins.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
            <PuzzleIcon className="size-6 text-muted-foreground" aria-hidden />
            <h2 className="font-semibold">{m.search_no_plugins()}</h2>
            <p className="max-w-md text-muted-foreground text-sm">{m.search_no_plugins_text()}</p>
            <Button asChild variant="outline" size="sm">
              <Link to="/settings" search={{ section: "search" }}>
                {m.search_manage_plugins()}
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <search>
              <form onSubmit={start} className="flex max-w-[720px] flex-wrap gap-2">
                <div className="relative min-w-[220px] flex-1 basis-full md:basis-0">
                  <SearchIcon
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder={m.search_placeholder()}
                    aria-label={m.search_term()}
                    className="pl-9"
                    autoFocus={!isMobile}
                  />
                </div>
                <Select
                  value={state.category}
                  onValueChange={(category) => {
                    searchStore.set((s) => ({ ...s, category }));
                    if (state.pattern) void start(undefined, { category });
                  }}
                >
                  <SelectTrigger className="min-w-0 flex-1 md:w-44 md:flex-none" aria-label={m.category()}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{m.search_all_categories()}</SelectItem>
                    {categories.map(([id, name]) => (
                      <SelectItem key={id} value={id}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SourcePicker
                  enabled={enabled}
                  chosen={chosen}
                  onClose={(next) => {
                    if (state.id !== undefined && pattern.trim()) void start(undefined, { plugins: next });
                  }}
                />
                {running ? (
                  <Button type="button" variant="outline" onClick={stop} className="w-full md:w-auto">
                    <SquareIcon /> {m.search_stop()}
                  </Button>
                ) : (
                  <Button type="submit" disabled={busy || !pattern.trim()} className="w-full md:w-auto">
                    {m.search_submit()}
                  </Button>
                )}
              </form>
            </search>

            {state.error && (
              <p role="alert" className="flex items-center gap-2 text-destructive text-sm">
                <CircleAlertIcon className="size-4" aria-hidden />
                {state.error === "python"
                  ? m.search_python()
                  : state.error === "busy"
                    ? m.search_too_many()
                    : m.search_failed()}
              </p>
            )}

            {state.id !== undefined && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <FacetedFilter
                    title={m.search_sources()}
                    options={engineOptions}
                    selected={engineFilter}
                    onChange={setEngineFilter}
                  />
                  <NumberFilter
                    title={m.search_min_seeds()}
                    value={minSeeds}
                    onChange={setMinSeeds}
                    presets={[1, 10, 50, 100]}
                    format={(v) => `≥ ${formatNumber(v)}`}
                  />
                  <NumberFilter
                    title={m.search_max_size()}
                    value={maxSize}
                    onChange={setMaxSize}
                    presets={[GB, 5 * GB, 10 * GB, 50 * GB]}
                    format={(v) => `≤ ${formatBytes(v)}`}
                  />
                  <span
                    className="ml-auto inline-flex items-center gap-2 text-[13px] text-muted-foreground tabular-nums"
                    data-testid="search-status"
                  >
                    {running && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />}
                    {running ? m.search_status_running({ n: total }) : m.search_status_done({ n: total })}
                    {rows.length !== total && ` · ${m.search_status_shown({ n: rows.length })}`}
                  </span>
                </div>

                <SearchResults
                  rows={rows}
                  running={running}
                  inList={inList}
                  onDownload={download}
                  sort={sort}
                  onSort={onSort}
                />
              </>
            )}

            {state.id === undefined && !state.error && (
              <p className="text-muted-foreground text-sm">
                {chosen.length
                  ? m.search_sources_hint_chosen({ n: chosen.length, total: enabled.length })
                  : m.search_sources_hint({ n: enabled.length })}{" "}
                <Link
                  to="/settings"
                  search={{ section: "search" }}
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  {m.search_manage_plugins()}
                </Link>
              </p>
            )}
          </>
        )}
      </main>
    </>
  );
}
