import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useLoginRequired, useMaindata } from "@/api/queries";
import type { Torrent } from "@/api/schemas";
import { newlyFinished } from "@/lib/finished";
import { formatSpeed } from "@/lib/format";
import { usePreferences } from "@/lib/ui-preferences";
import { m } from "@/paraglide/messages.js";

/** A notification of the system; on Android only the service worker may show one. */
async function notify(title: string, body: string, onClick: () => void) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const options = { body, icon: "./icons/icon-192.png", tag: "schwarm-finished" };
  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      onClick();
      n.close();
    };
  } catch {
    const worker = await navigator.serviceWorker?.getRegistration();
    await worker?.showNotification(title, options);
  }
}

/** The speed in the title of the tab, and a message when a download has finished. */
export function BrowserStatus() {
  const { data } = useMaindata();
  const prefs = usePreferences();
  const navigate = useNavigate();
  const seen = useRef(new Map<string, boolean>());

  const loginRequired = useLoginRequired();
  const dl = data?.serverState.dl_info_speed ?? 0;
  const up = data?.serverState.up_info_speed ?? 0;
  useEffect(() => {
    const speeds =
      prefs.titleSpeed && !loginRequired && (dl > 0 || up > 0) ? `↓ ${formatSpeed(dl)} ↑ ${formatSpeed(up)} · ` : "";
    document.title = `${speeds}Schwarm`;
  }, [prefs.titleSpeed, loginRequired, dl, up]);
  useEffect(
    () => () => {
      document.title = "Schwarm";
    },
    [],
  );

  const torrents = data?.torrents;
  useEffect(() => {
    if (!torrents) return;
    const finished = newlyFinished(Object.values(torrents), seen.current);
    const first = finished[0];
    if (!prefs.notifyFinished || !first) return;
    const names = (list: Torrent[]) => (list.length === 1 ? first.name : m.finished_many({ n: list.length }));
    const open = () =>
      navigate({ to: "/torrents", search: finished.length === 1 ? { torrent: first.hash } : { status: "completed" } });
    if (document.visibilityState === "visible" && document.hasFocus()) {
      toast.success(m.finished_title(), {
        description: names(finished),
        action: { label: m.details(), onClick: open },
      });
    } else void notify(m.finished_title(), names(finished), open);
  }, [torrents, prefs.notifyFinished, navigate]);

  return null;
}
