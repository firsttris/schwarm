import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { ArrowDownUpIcon, ArrowDownWideNarrowIcon, ArrowUpNarrowWideIcon, CheckIcon, DownloadIcon } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { SearchResult } from "@/api/schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatBytes, formatNumber, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

export type SortKey = "name" | "size" | "seeds" | "peers" | "engine" | "date";

function SortButton({
  label,
  k,
  sort,
  onSort,
  right,
}: {
  label: string;
  k: SortKey;
  sort: { key: SortKey; desc: boolean } | null;
  onSort: (k: SortKey) => void;
  right?: boolean;
}) {
  const active = sort?.key === k;
  const Icon = !active ? ArrowDownUpIcon : sort.desc ? ArrowDownWideNarrowIcon : ArrowUpNarrowWideIcon;
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("-mx-3 h-8", right && "flex-row-reverse", !active && "[&_svg]:opacity-0 hover:[&_svg]:opacity-100")}
      onClick={() => onSort(k)}
      aria-label={m.sort_by({ column: label })}
    >
      {label}
      <Icon className="size-3.5 text-muted-foreground" aria-hidden />
    </Button>
  );
}

/**
 * The results, as a table or as a list on the phone. Several sources can find thousands, so only
 * the rows on screen are rendered; the page itself scrolls.
 */
export function SearchResults({
  rows,
  running,
  inList,
  onDownload,
  sort,
  onSort,
}: {
  rows: SearchResult[];
  running: boolean;
  inList: (r: SearchResult) => boolean;
  onDownload: (r: SearchResult) => void;
  sort: { key: SortKey; desc: boolean } | null;
  onSort: (k: SortKey) => void;
}) {
  const isMobile = useIsMobile();
  // A source can find the same address twice. With the same key twice React leaves rows behind while scrolling
  const keys = useMemo(() => {
    const seen = new Map<string, number>();
    return rows.map((r) => {
      const key = r.fileUrl + r.engineName;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return `${n} ${key}`;
    });
  }, [rows]);
  const listRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLTableSectionElement>(null);
  const [top, setTop] = useState(0);
  // where the rows begin on the page; the filters above can wrap
  useLayoutEffect(() => {
    const start = listRef.current?.getBoundingClientRect().top ?? headRef.current?.getBoundingClientRect().bottom ?? 0;
    setTop(Math.round(start + window.scrollY));
  });
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => (isMobile ? 98 : 59),
    overscan: 10,
    scrollMargin: top,
  });
  const items = virtualizer.getVirtualItems();
  const before = items.length ? items[0]!.start - top : 0;
  const after = items.length ? virtualizer.getTotalSize() - (items.at(-1)!.end - top) : 0;

  const action = (r: SearchResult) =>
    inList(r) ? (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <CheckIcon className="size-4" aria-hidden />
        {m.search_in_list()}
      </span>
    ) : (
      <Button
        variant="outline"
        size="sm"
        onClick={() => onDownload(r)}
        aria-label={m.search_download_name({ name: r.fileName })}
      >
        <DownloadIcon />
        {m.search_download()}
      </Button>
    );

  const nameCell = (r: SearchResult) => (
    <span className="flex min-w-0 flex-col gap-0.5">
      {r.descrLink ? (
        <a
          href={r.descrLink}
          target="_blank"
          rel="noreferrer noopener"
          className="truncate font-medium hover:underline"
          title={m.search_open_description()}
        >
          {r.fileName}
        </a>
      ) : (
        <span className="truncate font-medium">{r.fileName}</span>
      )}
      <span className="text-[13px] text-muted-foreground">{formatRelative(r.pubDate)}</span>
    </span>
  );

  if (isMobile) {
    return (
      <div className="-mx-4 border-t" data-testid="search-results">
        <div ref={listRef} style={{ paddingTop: before, paddingBottom: after }}>
          {items.map((item) => {
            const r = rows[item.index]!;
            return (
              <div
                key={keys[item.index]}
                ref={virtualizer.measureElement}
                data-index={item.index}
                className="flex flex-col gap-2 border-b px-4 py-3"
              >
                {nameCell(r)}
                <div className="flex items-center justify-between gap-3 text-[13px] tabular-nums">
                  <span className="text-muted-foreground">
                    {formatBytes(r.fileSize)} ·{" "}
                    {m.search_seeds_peers({
                      seeds: formatNumber(Math.max(0, r.nbSeeders)),
                      peers: formatNumber(Math.max(0, r.nbLeechers)),
                    })}{" "}
                    · {r.engineName}
                  </span>
                  {action(r)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table
        className="w-full min-w-[760px] text-sm tabular-nums"
        aria-rowcount={rows.length + 1}
        data-testid="search-results"
      >
        <thead ref={headRef}>
          <tr className="border-b" aria-rowindex={1}>
            <th className="h-10 px-3 text-left font-medium">
              <SortButton label={m.col_name()} k="name" sort={sort} onSort={onSort} />
            </th>
            <th className="h-10 w-24 px-2 text-right font-medium">
              <SortButton label={m.col_size()} k="size" sort={sort} onSort={onSort} right />
            </th>
            <th className="h-10 w-24 px-2 text-right font-medium">
              <SortButton label={m.col_seeds()} k="seeds" sort={sort} onSort={onSort} right />
            </th>
            <th className="h-10 w-24 px-2 text-right font-medium">
              <SortButton label={m.col_peers()} k="peers" sort={sort} onSort={onSort} right />
            </th>
            <th className="h-10 w-44 px-2 text-left font-medium">
              <SortButton label={m.search_source()} k="engine" sort={sort} onSort={onSort} />
            </th>
            <th className="h-10 w-32 px-3">
              <span className="sr-only">{m.actions()}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {before > 0 && (
            <tr aria-hidden>
              <td colSpan={6} style={{ height: before, padding: 0 }} />
            </tr>
          )}
          {items.map((item) => {
            const r = rows[item.index]!;
            return (
              <tr
                key={keys[item.index]}
                ref={virtualizer.measureElement}
                data-index={item.index}
                aria-rowindex={item.index + 2}
                className="border-b last:border-b-0 hover:bg-muted/50"
              >
                <td className="max-w-0 px-3 py-2">{nameCell(r)}</td>
                <td className="px-2 text-right">{r.fileSize >= 0 ? formatBytes(r.fileSize) : "–"}</td>
                <td className="px-2 text-right font-medium">{r.nbSeeders >= 0 ? formatNumber(r.nbSeeders) : "–"}</td>
                <td className="px-2 text-right text-muted-foreground">
                  {r.nbLeechers >= 0 ? formatNumber(r.nbLeechers) : "–"}
                </td>
                <td className="px-2">
                  <Badge variant="outline">{r.engineName}</Badge>
                </td>
                <td className="px-3 text-right">{action(r)}</td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="h-24 text-center text-muted-foreground">
                {running ? m.search_waiting() : m.no_results()}
              </td>
            </tr>
          )}
          {after > 0 && (
            <tr aria-hidden>
              <td colSpan={6} style={{ height: after, padding: 0 }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
