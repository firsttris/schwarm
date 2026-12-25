import { ShieldAlertIcon, ShieldCheckIcon, ShieldXIcon, UnplugIcon } from "lucide-react";
import { useMaindata, useReachable } from "@/api/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

const offlineTitle = (odd: boolean) => (odd ? m.offline_odd_title() : m.offline_title());

/**
 * Connection state from sync/maindata → server_state (connection_status, set in
 * getTransferInfo() of synccontroller.cpp: "connected", "firewalled" or "disconnected").
 * Schwarm does not talk to a VPN container; it shows what qBittorrent knows.
 */
function useConnection() {
  const { data } = useMaindata();
  const { reachable, odd, lastAnswer } = useReachable();
  const s = data?.serverState ?? {};
  const status = reachable ? (s.connection_status ?? (lastAnswer ? "disconnected" : "unknown")) : "disconnected";
  const label = !reachable
    ? offlineTitle(odd)
    : status === "unknown"
      ? m.connection_unknown()
      : status === "connected"
        ? m.connection_connected()
        : status === "firewalled"
          ? m.connection_firewalled()
          : m.connection_disconnected();
  return { s, status, label };
}

export function ConnectionCard() {
  const { s, status, label } = useConnection();
  const Icon = status === "connected" ? ShieldCheckIcon : status === "firewalled" ? ShieldAlertIcon : ShieldXIcon;
  return (
    <div
      className="flex flex-col gap-1.5 rounded-lg border bg-background p-3 text-sm group-data-[collapsible=icon]:hidden"
      data-testid="connection-card"
    >
      <div className="flex items-center gap-2 font-medium">
        <Icon
          className={cn(
            "size-4",
            status === "connected" && "text-success",
            status === "disconnected" && "text-destructive",
          )}
          aria-hidden
        />
        {label}
      </div>
      <div className="text-muted-foreground text-xs/relaxed tabular-nums">
        <span className="font-mono">{s.last_external_address_v4 || s.last_external_address_v6 || "–"}</span>
        <br />
        {m.connection_details({
          nodes: formatNumber(s.dht_nodes ?? 0),
          free: formatBytes(s.free_space_on_disk ?? 0),
        })}
      </div>
    </div>
  );
}

export function ConnectionBadge() {
  const { status, label } = useConnection();
  return (
    <Badge variant="outline" className="h-7" title={label}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "connected"
            ? "bg-success"
            : status === "firewalled"
              ? "bg-muted-foreground"
              : status === "unknown"
                ? "bg-muted-foreground"
                : "bg-destructive",
        )}
      />
      {m.connection_short()}
    </Badge>
  );
}

/** In place of an empty list while nothing came from qBittorrent yet. */
export function NotLoaded() {
  const { reachable, odd } = useReachable();
  return <>{reachable ? m.loading_torrents() : offlineTitle(odd)}</>;
}

/** Above every page while qBittorrent does not answer, or not as it should: the figures below are old. */
export function OfflineBanner() {
  const { reachable, odd, lastAnswer } = useReachable();
  if (reachable) return null;
  const time = lastAnswer && new Intl.DateTimeFormat(getLocale(), { timeStyle: "short" }).format(lastAnswer);
  return (
    <div
      role="alert"
      className="sticky top-0 z-20 flex items-start gap-3 border-b bg-background px-4 py-3 text-sm md:rounded-t-xl md:px-6"
      data-testid="offline-banner"
    >
      <UnplugIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="flex flex-col gap-0.5">
        <span className="font-medium">{offlineTitle(odd)}</span>
        <span className="text-muted-foreground">
          {time && `${m.offline_since({ time })} `}
          {odd ? m.offline_odd_text() : !time && m.offline_start()}
        </span>
      </div>
      {odd && (
        <Button variant="outline" size="sm" className="ml-auto h-11 md:h-8" onClick={() => window.location.reload()}>
          {m.stopped_reload()}
        </Button>
      )}
    </div>
  );
}
