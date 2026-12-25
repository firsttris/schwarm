import { flexRender, type Row, type Table } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Fragment, type KeyboardEvent, type MouseEvent, useRef, useState } from "react";
import type { Torrent } from "@/api/schemas";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { queueMoves } from "@/lib/queue";
import { isStopped } from "@/lib/torrents";
import { usePreferences } from "@/lib/ui-preferences";
import { cn } from "@/lib/utils";
import { rangeWith } from "@/lib/virtual";
import { m } from "@/paraglide/messages.js";
import { NotLoaded } from "../connection";
import { tableWidth } from "./columns";
import { contextKit, TorrentMenuItems, torrentDialogStore, useTorrentActions } from "./torrent-actions";

/**
 * The torrent list as a data table. Rows are virtualised (thousands of torrents) by
 * rendering only the visible ones between two spacer rows. Click selects, Ctrl/⌘ and
 * Shift extend, a double click or Enter opens the details, right click the context menu.
 * Keys: Space start/stop, Delete remove, Ctrl+A select all, F2 rename, Esc clear.
 */
export function TorrentTable({
  table,
  allTorrents,
  loaded,
  selected,
  onOpen,
  onSelectOne,
  panelOpen,
}: {
  table: Table<Torrent>;
  /** Also those the filters hide: the queue goes over all of them. */
  allTorrents: Torrent[];
  /** False until qBittorrent sent the list for the first time. */
  loaded: boolean;
  selected: Torrent[];
  onOpen: (hash: string) => void;
  /** One row was picked with a click or the arrow keys: open details follow it. */
  onSelectOne: (hash: string) => void;
  /** Escape closes the open details first, then ends the selection. */
  panelOpen: boolean;
}) {
  const prefs = usePreferences();
  const scrollRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  /** The row the focus was in last, or its menu: it stays when sorting moves it out of sight. */
  const [pinned, setPinned] = useState<string | null>(null);
  const actions = useTorrentActions();
  const rows = table.getRowModel().rows;
  const rowHeight = prefs.density === "compact" ? 40 : 52;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 12,
    rangeExtractor: (range) => rangeWith(range, pinned ? rows.findIndex((r) => r.id === pinned) : -1),
  });
  const items = virtualizer.getVirtualItems();
  const padBottom = virtualizer.getTotalSize() - (items[items.length - 1]?.end ?? 0);
  const visibleColumns = table.getVisibleLeafColumns();

  const selectOnly = (hash: string) => {
    table.setRowSelection({ [hash]: true });
    onSelectOne(hash);
  };

  // Drag to reorder the queue, while the list is sorted by queue position (features.md)
  const sort = table.getState().sorting[0];
  const queueSorted = sort?.id === "priority" && !sort.desc;
  const dragged = useRef<string[]>([]);
  const [dropTarget, setDropTarget] = useState<{ hash: string; after: boolean } | null>(null);
  /** Dropping on a row further down puts the torrents below it, further up above it. */
  const dropsAfter = (target: Torrent) =>
    (rows.find((r) => r.id === dragged.current[0])?.original.priority ?? 0) < target.priority;
  const onDrop = (target: Torrent) => {
    setDropTarget(null);
    const moves = queueMoves(allTorrents, dragged.current, target.hash, dropsAfter(target));
    dragged.current = [];
    if (moves.length) void actions.moveInQueue(moves);
  };

  const onRowClick = (event: MouseEvent, row: Row<Torrent>, index: number) => {
    const hash = row.id;
    setFocused(hash);
    const from = event.shiftKey ? rows.findIndex((r) => r.id === anchor.current) : -1;
    if (from >= 0) {
      const [a, b] = from < index ? [from, index] : [index, from];
      const range = Object.fromEntries(rows.slice(a, b + 1).map((r) => [r.id, true]));
      table.setRowSelection(event.ctrlKey || event.metaKey ? (prev) => ({ ...prev, ...range }) : range);
      return;
    }
    anchor.current = hash;
    if (event.ctrlKey || event.metaKey) row.toggleSelected();
    else selectOnly(hash);
  };

  const onContextMenu = (row: Row<Torrent>) => {
    if (!row.getIsSelected()) selectOnly(row.id);
    anchor.current = row.id;
    setFocused(row.id);
  };

  const moveFocus = (delta: number, extend: boolean) => {
    if (!rows.length) return;
    const current = rows.findIndex((r) => r.id === focused);
    const next = Math.max(0, Math.min(rows.length - 1, current < 0 ? 0 : current + delta));
    const hash = rows[next]!.id;
    setFocused(hash);
    virtualizer.scrollToIndex(next);
    if (extend) table.setRowSelection((prev) => ({ ...prev, [hash]: true }));
    else {
      selectOnly(hash);
      anchor.current = hash;
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    // React also sends what happens in the menu of a row here; its keys are not for the list
    if (event.defaultPrevented || !event.currentTarget.contains(target)) return;
    if (target.closest("input, textarea")) return;
    if ((event.key === " " || event.key === "Enter") && target.closest("button")) return;
    const hashes = selected.map((t) => t.hash);
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveFocus(1, event.shiftKey);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveFocus(-1, event.shiftKey);
        break;
      case " ":
        if (!hashes.length) return;
        event.preventDefault();
        if (selected.every(isStopped)) void actions.start(hashes);
        else void actions.stop(hashes);
        break;
      case "Delete":
      case "Backspace":
        if (!hashes.length) return;
        event.preventDefault();
        torrentDialogStore.set({ kind: "remove", hashes });
        break;
      case "F2":
        if (hashes.length !== 1) return;
        event.preventDefault();
        torrentDialogStore.set({ kind: "rename", hashes });
        break;
      case "Enter": {
        const hash = rows.some((r) => r.id === focused) ? focused : hashes[0];
        if (!hash) return;
        event.preventDefault();
        onOpen(hash);
        break;
      }
      case "Escape":
        if (!panelOpen) table.resetRowSelection();
        break;
      case "a":
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          table.toggleAllRowsSelected(true);
        }
        break;
    }
  };

  return (
    <ContextMenu>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: keyboard shortcuts for the list (see above) */}
      <div
        ref={scrollRef}
        className="relative max-h-[calc(100svh-256px)] min-h-[160px] overflow-auto rounded-lg border focus-visible:outline-2 focus-visible:outline-ring/50"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the list takes the keyboard shortcuts
        tabIndex={0}
        onKeyDown={onKeyDown}
        data-testid="torrent-table"
      >
        <table
          className="w-full table-fixed border-collapse text-sm tabular-nums"
          style={{ minWidth: tableWidth(visibleColumns.map((c) => c.columnDef)) }}
          aria-label={m.nav_torrents()}
          aria-rowcount={rows.length}
        >
          <colgroup>
            {visibleColumns.map((c) => (
              <col key={c.id} style={c.columnDef.meta?.width ? { width: c.columnDef.meta.width } : undefined} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-[1] bg-background">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className={cn(
                      "h-10 whitespace-nowrap border-b px-2 text-left font-medium",
                      header.column.id === "select" && "pl-3",
                      header.column.columnDef.meta?.align === "right" && "text-right",
                    )}
                    aria-sort={
                      header.column.getIsSorted() === "asc"
                        ? "ascending"
                        : header.column.getIsSorted() === "desc"
                          ? "descending"
                          : undefined
                    }
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <ContextMenuTrigger asChild>
            <tbody>
              {items.map((item, i) => {
                const gap = item.start - (items[i - 1]?.end ?? 0);
                const row = rows[item.index]!;
                const isSelected = row.getIsSelected();
                return (
                  <Fragment key={row.id}>
                    {gap > 0 && (
                      <tr aria-hidden>
                        <td colSpan={visibleColumns.length} style={{ height: gap, padding: 0 }} />
                      </tr>
                    )}
                    <tr
                      data-state={isSelected ? "selected" : undefined}
                      data-focused={focused === row.id || undefined}
                      aria-selected={isSelected}
                      aria-rowindex={item.index + 2}
                      style={{ height: rowHeight }}
                      className="border-b transition-colors last:border-b-0 hover:bg-muted/50 data-[state=selected]:bg-muted data-[focused]:shadow-[inset_2px_0_0_var(--ring)] data-[drop=after]:shadow-[inset_0_-2px_0_var(--primary)] data-[drop=before]:shadow-[inset_0_2px_0_var(--primary)] [&[draggable=true]]:cursor-grab"
                      onClick={(e) => onRowClick(e, row, item.index)}
                      onDoubleClick={() => onOpen(row.id)}
                      onContextMenu={() => onContextMenu(row)}
                      onFocus={() => setPinned(row.id)}
                      draggable={queueSorted && row.original.priority > 0}
                      onDragStart={(e) => {
                        dragged.current = row.getIsSelected() ? selected.map((t) => t.hash) : [row.id];
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", row.original.name);
                      }}
                      onDragOver={(e) => {
                        if (!dragged.current.length) return;
                        e.preventDefault();
                        setDropTarget({ hash: row.id, after: dropsAfter(row.original) });
                      }}
                      onDragLeave={() => setDropTarget((t) => (t?.hash === row.id ? null : t))}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onDrop(row.original);
                      }}
                      onDragEnd={() => {
                        dragged.current = [];
                        setDropTarget(null);
                      }}
                      data-drop={dropTarget?.hash === row.id ? (dropTarget.after ? "after" : "before") : undefined}
                      data-testid="torrent-row"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cn(
                            "overflow-hidden whitespace-nowrap px-2",
                            cell.column.id === "select" && "pl-3",
                            cell.column.columnDef.meta?.align === "right" && "text-right",
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  </Fragment>
                );
              })}
              {padBottom > 0 && (
                <tr aria-hidden>
                  <td colSpan={visibleColumns.length} style={{ height: padBottom, padding: 0 }} />
                </tr>
              )}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={visibleColumns.length} className="h-32 text-center text-muted-foreground">
                    {loaded ? m.no_torrents() : <NotLoaded />}
                  </td>
                </tr>
              )}
            </tbody>
          </ContextMenuTrigger>
        </table>
      </div>
      <ContextMenuContent className="w-64" data-testid="torrent-context-menu">
        <TorrentMenuItems kit={contextKit} torrents={selected} />
      </ContextMenuContent>
    </ContextMenu>
  );
}
