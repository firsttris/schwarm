import type { Table } from "@tanstack/react-table";
import {
  ArrowDownUpIcon,
  CirclePauseIcon,
  CirclePlayIcon,
  EllipsisIcon,
  FilterIcon,
  ListChecksIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import type { Torrent } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { TextFilter } from "@/lib/torrents";
import { m } from "@/paraglide/messages.js";
import { dropdownKit, TorrentMenuItems, useTorrentActions } from "./torrent-actions";

/** What the phone offers for sorting; the other columns exist only in the table. */
const sortable = ["name", "status", "progress", "speed", "eta", "ratio", "size", "added_on", "priority"];
const DEFAULT = "";

function SortMenu({ table, onSelect }: { table: Table<Torrent>; onSelect: () => void }) {
  const sort = table.getState().sorting[0];
  const sortBy = (id: string) => {
    if (id === DEFAULT) table.setSorting([]);
    else table.setSorting([{ id, desc: table.getColumn(id)?.getFirstSortDir() === "desc" }]);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="size-11" aria-label={m.sort_menu()}>
          <ArrowDownUpIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 [&_[role=menuitem]]:min-h-11 [&_[role=menuitemradio]]:min-h-11">
        <DropdownMenuItem onSelect={onSelect}>
          <ListChecksIcon /> {m.select_several()}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground text-xs">{m.sort_title()}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort?.id ?? DEFAULT} onValueChange={sortBy}>
          <DropdownMenuRadioItem value={DEFAULT}>{m.sort_default()}</DropdownMenuRadioItem>
          {sortable.map((id) => (
            <DropdownMenuRadioItem key={id} value={id}>
              {table.getColumn(id)?.columnDef.meta?.label?.()}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {sort && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={sort.desc ? "desc" : "asc"}
              onValueChange={(v) => table.setSorting([{ id: sort.id, desc: v === "desc" }])}
            >
              <DropdownMenuRadioItem value="asc">{m.sort_asc()}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="desc">{m.sort_desc()}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Above the phone list: search, sorting and the filters of the sidebar. */
export function PhoneToolbar({
  table,
  text,
  onText,
  onFilters,
  onSelect,
}: {
  table: Table<Torrent>;
  text: TextFilter;
  onText: (f: TextFilter) => void;
  onFilters: () => void;
  onSelect: () => void;
}) {
  return (
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={text.text}
          onChange={(e) => onText({ ...text, text: e.target.value })}
          placeholder={m.filter_placeholder()}
          aria-label={m.filter_label()}
          enterKeyHint="search"
          className="h-11 pr-11 pl-9"
          data-testid="phone-filter"
        />
        {text.text && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-0 right-0 size-11"
            aria-label={m.clear_text()}
            onClick={() => onText({ ...text, text: "" })}
          >
            <XIcon />
          </Button>
        )}
      </div>
      <SortMenu table={table} onSelect={onSelect} />
      <Button variant="outline" size="icon" className="size-11" aria-label={m.filters()} onClick={onFilters}>
        <FilterIcon />
      </Button>
    </div>
  );
}

/** While selecting on the phone, in place of the tab bar: count, all, start, stop, the rest, end. */
export function SelectionBar({
  table,
  selected,
  onClose,
}: {
  table: Table<Torrent>;
  selected: Torrent[];
  onClose: () => void;
}) {
  const actions = useTorrentActions();
  const hashes = selected.map((t) => t.hash);
  const none = !selected.length;
  return (
    <div
      role="toolbar"
      aria-label={m.n_selected({ n: selected.length })}
      className="fixed inset-x-0 bottom-0 z-[25] flex min-h-[69px] items-center gap-1 border-t bg-background px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
      data-testid="selection-bar"
    >
      <Button variant="ghost" size="icon" className="size-11" aria-label={m.select_end()} onClick={onClose}>
        <XIcon className="size-5" />
      </Button>
      <span className="flex-1 font-medium tabular-nums">{m.n_selected({ n: selected.length })}</span>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={m.select_all()}
        onClick={() => table.toggleAllRowsSelected(true)}
      >
        <ListChecksIcon className="size-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={m.action_start()}
        disabled={none}
        onClick={() => actions.start(hashes)}
      >
        <CirclePlayIcon className="size-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={m.action_stop()}
        disabled={none}
        onClick={() => actions.stop(hashes)}
      >
        <CirclePauseIcon className="size-5" />
      </Button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-11" aria-label={m.more_actions()} disabled={none}>
            <EllipsisIcon className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <TorrentMenuItems kit={dropdownKit} torrents={selected} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
