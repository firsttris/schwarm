import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  getCoreRowModel,
  getSortedRowModel,
  type RowSelectionState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMaindata } from "@/api/queries";
import type { Torrent } from "@/api/schemas";
import { useSidebar } from "@/components/ui/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useElementWidth } from "@/hooks/use-element-width";
import { useIsMobile } from "@/hooks/use-mobile";
import { kindLabel, statusLabel } from "@/lib/labels";
import { lazyNamed, WhenUsed } from "@/lib/lazy";
import { filterStore, lastSearchStore, sortingStore } from "@/lib/list-state";
import {
  countBy,
  filterTorrents,
  matchesStatus,
  type StatusKind,
  statusKind,
  type TextFilter,
  TRACKER_ERROR,
  TRACKER_WARNING,
  TRACKERLESS,
  textMatcher,
  UNCATEGORIZED,
} from "@/lib/torrents";
import { usePreferences } from "@/lib/ui-preferences";
import { m } from "@/paraglide/messages.js";
import { Route, type TorrentsSearch } from "@/routes/torrents";
import { NotLoaded } from "../connection";
import { PageHeader } from "../page-header";
import { fitColumns, torrentColumns } from "./columns";
import { PhoneList } from "./phone-list";
import { PhoneToolbar, SelectionBar } from "./phone-toolbar";
import { RowActions } from "./row-actions";
import { TableFooter } from "./table-footer";
import { Toolbar } from "./toolbar";
import { TorrentDialogs } from "./torrent-dialogs";
import { TorrentTable } from "./torrent-table";

function crumbFor(search: TorrentsSearch): string {
  if (search.category) return search.category === UNCATEGORIZED ? m.uncategorized() : search.category;
  if (search.tag) return search.tag;
  if (search.tracker) {
    if (search.tracker === TRACKERLESS) return m.trackerless();
    if (search.tracker === TRACKER_ERROR) return m.tracker_error();
    if (search.tracker === TRACKER_WARNING) return m.tracker_warning();
    return search.tracker;
  }
  return statusLabel(search.status ?? "all");
}

/** "3 laden, 4 seeden, 2 gestoppt, 1 mit Fehler." */
function summary(torrents: Torrent[]): string {
  if (!torrents.length) return m.summary_empty();
  const parts = [
    [countBy(torrents, (t) => matchesStatus(t, "downloading")), m.summary_downloading],
    [countBy(torrents, (t) => matchesStatus(t, "seeding")), m.summary_seeding],
    [countBy(torrents, (t) => matchesStatus(t, "stopped")), m.summary_stopped],
    [countBy(torrents, (t) => matchesStatus(t, "errored")), m.summary_errored],
  ] as const;
  const text = parts
    .filter(([n]) => n > 0)
    .map(([n, msg]) => msg({ n }))
    .join(", ");
  return text ? `${text}.` : m.summary_count({ n: torrents.length });
}

// The details (with uPlot) load when a torrent is opened for the first time
const TorrentDetails = lazyNamed(() => import("../details/torrent-details"), "TorrentDetails");

export function TorrentsPage() {
  const search = useSearch({ from: Route.id });
  const navigate = useNavigate({ from: Route.fullPath });
  const { data, isSuccess, isPlaceholderData } = useMaindata();
  const loaded = isSuccess && !isPlaceholderData;
  const prefs = usePreferences();
  const isMobile = useIsMobile();
  const { setOpenMobile } = useSidebar();

  const { text, status: statusFacet, category: categoryFacet } = filterStore.use();
  const setText = (next: TextFilter) => filterStore.set((s) => ({ ...s, text: next }));
  const { sorting } = sortingStore.use();
  const [picked, setPicked] = useState<RowSelectionState>({});
  /** The phone list shows checkboxes, and a tap selects instead of opening. */
  const [selecting, setSelecting] = useState(false);
  const endSelecting = () => {
    setSelecting(false);
    setPicked({});
  };

  useEffect(() => lastSearchStore.set({ ...search, torrent: undefined, tab: undefined }), [search]);

  const all = useMemo(() => Object.values(data?.torrents ?? {}), [data?.torrents]);
  // Sidebar filters (status, category, tag, tracker) from the URL
  const scoped = useMemo(
    () =>
      data
        ? filterTorrents(data, {
            status: search.status ?? "all",
            category: search.category,
            tag: search.tag,
            tracker: search.tracker,
          })
        : [],
    [data, search.status, search.category, search.tag, search.tracker],
  );
  // Filter field and faceted filters of the toolbar
  const rows = useMemo(() => {
    const match = textMatcher(text);
    const kinds = new Set(statusFacet);
    const cats = new Set(categoryFacet);
    return scoped.filter(
      (t) =>
        match(t) &&
        (!kinds.size || kinds.has(statusKind(t.state))) &&
        (!cats.size || cats.has(t.category || UNCATEGORIZED)),
    );
  }, [scoped, text, statusFacet, categoryFacet]);

  // Only what the list shows is selected: no key or button may reach a torrent the filters hide
  const rowSelection = useMemo<RowSelectionState>(
    () => Object.fromEntries(rows.filter((t) => picked[t.hash]).map((t) => [t.hash, true])),
    [rows, picked],
  );
  useEffect(() => {
    if (Object.keys(picked).some((h) => !rowSelection[h])) setPicked(rowSelection);
  }, [picked, rowSelection]);

  const panelOpen = !!search.torrent && !isMobile;
  const listRef = useRef<HTMLDivElement>(null);
  const listWidth = useElementWidth(listRef);

  // Opening is a step back in the browser; going through torrents while they are open is not
  const panelOpenRef = useRef(panelOpen);
  panelOpenRef.current = panelOpen;
  // Stable, because new columns mount every cell again and the focused one would lose the focus
  const openDetails = useCallback(
    (hash: string) => navigate({ search: (prev) => ({ ...prev, torrent: hash }), replace: panelOpenRef.current }),
    [navigate],
  );

  const columns = useMemo(
    () => torrentColumns({ onOpen: openDetails, actions: (t) => <RowActions torrent={t} /> }),
    [openDetails],
  );

  const columnVisibility = useMemo<VisibilityState>(() => {
    const visible = panelOpen ? fitColumns(columns, prefs.columns, listWidth) : new Set(prefs.columns);
    return Object.fromEntries(
      columns.filter((c) => c.enableHiding !== false).map((c) => [c.id as string, visible.has(c.id as string)]),
    );
  }, [columns, prefs.columns, panelOpen, listWidth]);

  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (t) => t.hash,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
    },
    onSortingChange: (updater) =>
      sortingStore.set((s) => ({ sorting: typeof updater === "function" ? updater(s.sorting) : updater })),
    onRowSelectionChange: setPicked,
    enableSortingRemoval: true,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selected = useMemo(
    () =>
      Object.keys(rowSelection)
        .map((h) => data?.torrents[h])
        .filter((t): t is Torrent => !!t),
    [rowSelection, data?.torrents],
  );

  const statusOptions = useMemo(() => {
    const counts = new Map<StatusKind, number>();
    for (const t of scoped) counts.set(statusKind(t.state), (counts.get(statusKind(t.state)) ?? 0) + 1);
    return [...counts.entries()].map(([kind, count]) => ({ value: kind, label: kindLabel(kind), count }));
  }, [scoped]);

  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of scoped) counts.set(t.category || UNCATEGORIZED, (counts.get(t.category || UNCATEGORIZED) ?? 0) + 1);
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, count]) => ({ value, label: value === UNCATEGORIZED ? m.uncategorized() : value, count }));
  }, [scoped]);

  const crumb = crumbFor(search);
  const phoneStatus = search.status ?? "all";

  const details = (
    <WhenUsed
      active={!!search.torrent}
      onClose={() => navigate({ search: (prev) => ({ ...prev, torrent: undefined }) })}
    >
      <TorrentDetails hash={search.torrent} />
    </WhenUsed>
  );

  return (
    <>
      <PageHeader
        crumbs={[m.nav_torrents(), crumb]}
        title={m.nav_torrents()}
        phoneExtra={
          <>
            <PhoneToolbar
              table={table}
              text={text}
              onText={setText}
              onFilters={() => setOpenMobile(true)}
              onSelect={() => setSelecting(true)}
            />
            <Tabs
              value={["all", "downloading", "seeding", "errored"].includes(phoneStatus) ? phoneStatus : ""}
              onValueChange={(v) =>
                navigate({
                  search: (prev) => ({ ...prev, status: v === "all" ? undefined : (v as TorrentsSearch["status"]) }),
                })
              }
            >
              <TabsList className="h-11 w-full">
                {(["all", "downloading", "seeding", "errored"] as const).map((f) => (
                  <TabsTrigger key={f} value={f} className="tabular-nums">
                    {f === "all" ? statusLabel(f) : `${statusLabel(f)} ${countBy(all, (t) => matchesStatus(t, f))}`}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </>
        }
      />
      {isMobile ? (
        <>
          <PhoneList
            table={table}
            loaded={loaded}
            selecting={selecting}
            selected={selected}
            onSelect={(hash) => {
              setSelecting(true);
              setPicked((prev) => ({ ...prev, [hash]: true }));
            }}
            onOpen={openDetails}
          />
          {selecting && <SelectionBar table={table} selected={selected} onClose={endSelecting} />}
        </>
      ) : (
        <div className="flex min-w-0 flex-1">
          <main className="flex min-w-0 flex-1 flex-col gap-4 px-6 py-5">
            <div ref={listRef} aria-hidden className="-mb-4 h-0" />
            <div className="flex flex-col gap-1">
              <h1 className="font-semibold text-2xl tracking-tight">{m.nav_torrents()}</h1>
              <p className="text-muted-foreground" data-testid="summary">
                {loaded ? summary(scoped) : <NotLoaded />}
              </p>
            </div>
            <Toolbar
              table={table}
              text={text}
              onText={setText}
              selected={selected}
              facets={[
                {
                  title: m.col_status(),
                  options: statusOptions,
                  selected: statusFacet,
                  onChange: (status) => filterStore.set((s) => ({ ...s, status })),
                },
                {
                  title: m.col_category(),
                  options: categoryOptions,
                  selected: categoryFacet,
                  onChange: (category) => filterStore.set((s) => ({ ...s, category })),
                },
              ]}
            />
            <TorrentTable
              table={table}
              loaded={loaded}
              selected={selected}
              onOpen={openDetails}
              allTorrents={all}
              onSelectOne={(hash) => panelOpen && openDetails(hash)}
              panelOpen={panelOpen}
            />
            <TableFooter table={table} />
          </main>
          {details}
        </div>
      )}
      {isMobile && details}
      <TorrentDialogs
        onRemoved={(hashes) => {
          if (search.torrent && hashes.includes(search.torrent))
            navigate({ search: (prev) => ({ ...prev, torrent: undefined }) });
        }}
      />
    </>
  );
}
