import type { Table } from "@tanstack/react-table";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { CheckIcon, ListChecksIcon } from "lucide-react";
import { useRef, useState } from "react";
import type { Torrent } from "@/api/schemas";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Progress } from "@/components/ui/progress";
import { formatBytes, formatEta, formatPercent, formatRatio, formatSpeed, percentValue } from "@/lib/format";
import { kindLabel } from "@/lib/labels";
import { statusKind } from "@/lib/torrents";
import { cn } from "@/lib/utils";
import { rangeWith } from "@/lib/virtual";
import { m } from "@/paraglide/messages.js";
import { NotLoaded } from "../connection";
import { mainSpeed } from "./columns";
import { contextKit, TorrentMenuItems } from "./torrent-actions";

function statusLine(t: Torrent): { text: string; right: string; bad: boolean } {
  const kind = statusKind(t.state);
  const speed = mainSpeed(t);
  const label = kindLabel(kind);
  const bad = kind === "error" || kind === "missing";
  if (bad) return { text: label, right: "", bad };
  const text =
    speed !== undefined && (kind === "downloading" || kind === "seeding") ? `${label} · ${formatSpeed(speed)}` : label;
  const right =
    kind === "downloading" || kind === "stalled" || kind === "metadata"
      ? t.eta > 0 && t.eta < 8640000
        ? m.eta_left({ eta: formatEta(t.eta) })
        : ""
      : kind === "seeding"
        ? m.ratio_value({ ratio: formatRatio(t.ratio) })
        : formatBytes(t.size);
  return { text, right, bad };
}

/** The phone list (docs/mockup/PhoneListe.dc.html): tap opens the details, long press the actions; selecting several works with checkboxes. */
export function PhoneList({
  table,
  loaded,
  selecting,
  selected,
  onSelect,
  onOpen,
}: {
  table: Table<Torrent>;
  /** False until qBittorrent sent the list for the first time. */
  loaded: boolean;
  /** With checkboxes: a tap selects instead of opening the details. */
  selecting: boolean;
  selected: Torrent[];
  /** "Auswählen" in the long-press menu: starts selecting with this torrent. */
  onSelect: (hash: string) => void;
  onOpen: (hash: string) => void;
}) {
  const rows = table.getRowModel().rows;
  /** The torrent whose menu was opened last: it stays when sorting moves it out of sight. */
  const [pinned, setPinned] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => 89,
    overscan: 8,
    getItemKey: (i) => rows[i]?.id ?? i,
    rangeExtractor: (range) => rangeWith(range, pinned ? rows.findIndex((r) => r.id === pinned) : -1),
    scrollMargin: listRef.current?.offsetTop ?? 0,
  });
  const items = virtualizer.getVirtualItems();

  if (!rows.length) {
    return (
      <p className="border-t px-4 py-12 text-center text-muted-foreground">
        {loaded ? m.no_torrents() : <NotLoaded />}
      </p>
    );
  }

  return (
    <div
      ref={listRef}
      className="relative border-t"
      style={{ height: virtualizer.getTotalSize() }}
      data-testid="phone-list"
    >
      {items.map((item) => {
        const row = rows[item.index]!;
        const t = row.original;
        const checked = selecting && row.getIsSelected();
        const line = statusLine(t);
        return (
          <ContextMenu key={t.hash} onOpenChange={(open) => open && setPinned(t.hash)}>
            <ContextMenuTrigger asChild>
              <button
                type="button"
                ref={virtualizer.measureElement}
                data-index={item.index}
                onClick={() => (selecting ? row.toggleSelected() : onOpen(t.hash))}
                aria-pressed={selecting ? checked : undefined}
                className={cn(
                  "absolute inset-x-0 flex flex-col gap-2 border-b px-4 py-3 text-left active:bg-muted [-webkit-touch-callout:none] [user-select:none]",
                  selecting && "pl-12",
                  checked && "bg-muted",
                )}
                style={{ transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)` }}
                data-testid="phone-row"
              >
                {selecting && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1/2 left-4 flex size-5 -translate-y-1/2 items-center justify-center rounded-md border border-input",
                      checked && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {checked && <CheckIcon className="size-3.5" />}
                  </span>
                )}
                <span className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                  <span className="font-medium text-[13px] tabular-nums">{formatPercent(t.progress)}</span>
                </span>
                <Progress value={percentValue(t.progress)} className="h-1.5" aria-hidden />
                <span className="flex justify-between gap-3 text-[13px] tabular-nums">
                  <span className={cn("truncate", line.bad ? "text-destructive" : "text-muted-foreground")}>
                    {line.text}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{line.right}</span>
                </span>
              </button>
            </ContextMenuTrigger>
            <ContextMenuContent className="w-64">
              {!selecting && (
                <ContextMenuItem onSelect={() => onSelect(t.hash)}>
                  <ListChecksIcon /> {m.select()}
                </ContextMenuItem>
              )}
              <TorrentMenuItems kit={contextKit} torrents={checked ? selected : [t]} />
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </div>
  );
}
