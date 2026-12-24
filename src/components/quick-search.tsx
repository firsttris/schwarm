import { useNavigate } from "@tanstack/react-router";
import {
  ChartColumnIcon,
  CirclePauseIcon,
  CirclePlayIcon,
  FilePlus2Icon,
  FolderIcon,
  GaugeIcon,
  ListIcon,
  type LucideIcon,
  PlusIcon,
  RssIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  TagsIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { useMaindata, useRunAction } from "@/api/queries";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { openAddDialog } from "@/lib/add-dialog";
import { formatPercent } from "@/lib/format";
import { openManage } from "@/lib/manage";
import { quickSearchStore } from "@/lib/quick-search";
import { openCreator } from "@/lib/system";
import { statusKind, textMatcher } from "@/lib/torrents";
import { m } from "@/paraglide/messages.js";
import { statusIcon } from "./torrents/columns";

const MAX_TORRENTS = 30;

interface Entry {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

/** One field for torrents, pages and actions (docs/spec.md: Command for the `/` quick search). */
export function QuickSearch() {
  const { open } = quickSearchStore.use();
  const { data } = useMaindata();
  const navigate = useNavigate();
  const runAction = useRunAction();
  const [text, setText] = useState("");
  useEffect(() => {
    if (open) setText("");
  }, [open]);

  const close = () => quickSearchStore.set({ open: false });
  const pick = (run: () => void) => () => {
    close();
    run();
  };

  const match = textMatcher({ text, field: "name", regex: false });
  const torrents = text.trim()
    ? Object.values(data?.torrents ?? {})
        .filter(match)
        .slice(0, MAX_TORRENTS)
    : [];
  const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = (entries: Entry[]) =>
    entries.filter((e) => terms.every((term) => e.label.toLowerCase().includes(term)));

  const pages = matching([
    { id: "torrents", label: m.nav_torrents(), icon: ListIcon, run: () => navigate({ to: "/torrents" }) },
    { id: "search", label: m.nav_search(), icon: SearchIcon, run: () => navigate({ to: "/search" }) },
    { id: "rss", label: m.nav_rss(), icon: RssIcon, run: () => navigate({ to: "/rss" }) },
    { id: "statistics", label: m.nav_statistics(), icon: ChartColumnIcon, run: () => navigate({ to: "/statistics" }) },
    {
      id: "settings",
      label: m.nav_settings(),
      icon: SlidersHorizontalIcon,
      run: () => navigate({ to: "/settings" }),
    },
    {
      id: "all-options",
      label: `${m.nav_settings()}: ${m.prefs_all()}`,
      icon: SlidersHorizontalIcon,
      run: () => navigate({ to: "/settings", search: { section: "all" } }),
    },
    ...Object.keys(data?.categories ?? {}).map((name) => ({
      id: `category-${name}`,
      label: `${m.category()}: ${name}`,
      icon: FolderIcon,
      run: () => navigate({ to: "/torrents", search: { category: name } }),
    })),
  ]);
  const actions = matching([
    { id: "add", label: m.add_torrent(), icon: PlusIcon, run: () => openAddDialog() },
    {
      id: "slow",
      label: m.slow_mode(),
      icon: GaugeIcon,
      run: () => runAction(() => api.toggleSpeedLimitsMode()),
    },
    {
      id: "start-all",
      label: m.start_all(),
      icon: CirclePlayIcon,
      run: () => runAction(() => api.start(["all"]), { success: m.toast_all_started() }),
    },
    {
      id: "stop-all",
      label: m.stop_all(),
      icon: CirclePauseIcon,
      run: () => runAction(() => api.stop(["all"]), { success: m.toast_all_stopped() }),
    },
    { id: "manage", label: m.manage_title(), icon: TagsIcon, run: () => openManage("categories") },
    { id: "creator", label: m.creator_title(), icon: FilePlus2Icon, run: openCreator },
  ]);

  const group = (heading: string, entries: Entry[]) =>
    entries.length > 0 && (
      <CommandGroup heading={heading}>
        {entries.map((e) => (
          <CommandItem key={e.id} value={e.id} onSelect={pick(e.run)}>
            <e.icon /> {e.label}
          </CommandItem>
        ))}
      </CommandGroup>
    );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent
        className="top-[12svh] translate-y-0 overflow-hidden p-0 sm:max-w-xl"
        showCloseButton={false}
        data-testid="quick-search"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{m.quick_search()}</DialogTitle>
          <DialogDescription>{m.quick_search_placeholder()}</DialogDescription>
        </DialogHeader>
        <Command shouldFilter={false} className="**:data-[slot=command-input-wrapper]:h-12">
          <CommandInput value={text} onValueChange={setText} placeholder={m.quick_search_placeholder()} />
          <CommandList className="max-h-[60svh]">
            <CommandEmpty>{m.no_results()}</CommandEmpty>
            {torrents.length > 0 && (
              <CommandGroup heading={m.nav_torrents()}>
                {torrents.map((t) => {
                  const Icon = statusIcon[statusKind(t.state)];
                  return (
                    <CommandItem
                      key={t.hash}
                      value={t.hash}
                      onSelect={pick(() => navigate({ to: "/torrents", search: { torrent: t.hash } }))}
                    >
                      <Icon />
                      <span className="truncate">{t.name}</span>
                      <CommandShortcut className="shrink-0 tabular-nums tracking-normal">
                        {formatPercent(t.progress)}
                      </CommandShortcut>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
            {group(m.quick_search_actions(), actions)}
            {group(m.quick_search_goto(), pages)}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
