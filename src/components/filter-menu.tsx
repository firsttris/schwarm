import { useNavigate } from "@tanstack/react-router";
import { CirclePauseIcon, CirclePlayIcon, SquarePenIcon, Trash2Icon, UnplugIcon, ZapIcon } from "lucide-react";
import type { ReactNode } from "react";
import { api } from "@/api/client";
import { useMaindata, useRunAction } from "@/api/queries";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { confirm } from "@/lib/confirm";
import { useFeatures } from "@/lib/features";
import { trackerHost } from "@/lib/format";
import { openManage } from "@/lib/manage";
import { filterTorrents, UNCATEGORIZED } from "@/lib/torrents";
import { m } from "@/paraglide/messages.js";
import type { TorrentsSearch } from "@/routes/torrents";
import { torrentDialogStore, useTorrentActions } from "./torrents/torrent-actions";

/**
 * The context menu of a category, tag or tracker in the sidebar: actions for all its torrents
 * (those the filter shows), and what belongs to the filter itself.
 */
export function FilterMenu({
  filter,
  label,
  onAction,
  children,
}: {
  filter: Pick<TorrentsSearch, "category" | "tag" | "tracker">;
  label: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-72 max-md:[&_[role=menuitem]]:min-h-11">
        <FilterMenuItems filter={filter} label={label} onAction={onAction} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

function FilterMenuItems({
  filter,
  label,
  onAction,
}: {
  filter: Pick<TorrentsSearch, "category" | "tag" | "tracker">;
  label: string;
  onAction: () => void;
}) {
  const { data } = useMaindata();
  const actions = useTorrentActions();
  const run = useRunAction();
  const navigate = useNavigate();
  const has = useFeatures();
  if (!data) return null;
  const hashes = filterTorrents(data, { status: "all", ...filter }).map((t) => t.hash);
  const none = !hashes.length;
  const host = filter.tracker && !filter.tracker.startsWith("\0") ? filter.tracker : undefined;
  const urls = host ? Object.keys(data.trackers).filter((url) => trackerHost(url) === host) : [];

  const removeTorrents = () => {
    onAction();
    // the list then shows what the question is about
    void navigate({ to: "/torrents", search: filter });
    torrentDialogStore.set({ kind: "remove", hashes });
  };
  const removeTracker = () => {
    onAction();
    confirm({
      title: m.tracker_remove_title({ host: host ?? "" }),
      text: m.tracker_remove_text({ n: hashes.length }),
      action: m.remove_confirm(),
      onConfirm: () =>
        run(
          async () => {
            const decoded = has("trackerUrlsDecoded");
            if (has("trackersOfMany")) await api.removeTrackers(hashes.join("|"), urls, decoded);
            else for (const hash of hashes) await api.removeTrackers(hash, urls, decoded);
          },
          { success: m.toast_tracker_removed({ host: host ?? "" }) },
        ),
    });
  };

  return (
    <>
      <ContextMenuLabel className="truncate text-muted-foreground text-xs">{label}</ContextMenuLabel>
      <ContextMenuItem disabled={none} onSelect={() => actions.start(hashes)}>
        <CirclePlayIcon /> {m.action_start()}
      </ContextMenuItem>
      <ContextMenuItem disabled={none} onSelect={() => actions.stop(hashes)}>
        <CirclePauseIcon /> {m.action_stop()}
      </ContextMenuItem>
      <ContextMenuItem disabled={none} onSelect={() => actions.forceStart(hashes)}>
        <ZapIcon /> {m.action_force_start()}
      </ContextMenuItem>
      <ContextMenuSeparator />
      {((filter.category && filter.category !== UNCATEGORIZED) || filter.tag) && (
        <ContextMenuItem
          onSelect={() => {
            onAction();
            openManage(filter.tag ? "tags" : "categories", filter.category);
          }}
        >
          <SquarePenIcon /> {m.filter_menu_edit()}
        </ContextMenuItem>
      )}
      {host && (
        <ContextMenuItem variant="destructive" disabled={!urls.length} onSelect={removeTracker}>
          <UnplugIcon /> {m.tracker_remove_all()}
        </ContextMenuItem>
      )}
      <ContextMenuItem variant="destructive" disabled={none} onSelect={removeTorrents}>
        <Trash2Icon /> {m.filter_menu_remove({ n: hashes.length })}
      </ContextMenuItem>
    </>
  );
}
