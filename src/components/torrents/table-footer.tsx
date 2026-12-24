import type { Table } from "@tanstack/react-table";
import type { Torrent } from "@/api/schemas";
import { m } from "@/paraglide/messages.js";

/** "2 von 10 Zeilen ausgewählt." The rows are virtualised, so the list needs no pages. */
export function TableFooter({ table }: { table: Table<Torrent> }) {
  const selected = Object.keys(table.getState().rowSelection).length;
  const total = table.getRowModel().rows.length;
  return (
    <span className="text-[13px] text-muted-foreground tabular-nums" data-testid="row-count">
      {m.rows_selected({ selected, total })}
    </span>
  );
}
