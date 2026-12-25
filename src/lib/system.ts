import type { QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { api, isAuthError } from "@/api/client";
import { authState, finishLogin, forgetSession } from "@/api/queries";
import { m } from "@/paraglide/messages.js";
import { createMemoryStore, resetMemoryStores } from "./store";

/** Dialogs opened from the app menu and Settings → "System", and whether qBittorrent was shut down. */
export const systemStore = createMemoryStore<{ creator: boolean; shutdown: boolean; stopped: boolean }>({
  creator: false,
  shutdown: false,
  stopped: false,
});

export const openCreator = () => systemStore.set((s) => ({ ...s, creator: true }));
export const openShutdown = () => systemStore.set((s) => ({ ...s, shutdown: true }));

/** The other tabs of this Schwarm: they share the session, so they log out and in together. */
const tabs =
  typeof window === "undefined" || typeof BroadcastChannel === "undefined"
    ? undefined
    : new BroadcastChannel(`schwarm-login ${new URL(".", location.href).pathname}`);

/** The login screen, with nothing left of what was shown, typed or filtered before. */
function leave(queryClient: QueryClient) {
  authState.logout();
  resetMemoryStores();
  forgetSession(queryClient);
  toast.dismiss();
  // the address may hold a category, a tracker or a torrent
  location.replace("#/torrents");
}

/** auth/logout, then the login screen (qBittorrent drops the session). Without an answer the session still lives. */
export async function logout(queryClient: QueryClient) {
  try {
    await api.logout();
  } catch (error) {
    if (!isAuthError(error)) {
      toast.error(m.logout_failed(), { description: m.logout_failed_text() });
      return;
    }
  }
  leave(queryClient);
  tabs?.postMessage("logout");
}

export function loggedIn(queryClient: QueryClient) {
  finishLogin(queryClient);
  tabs?.postMessage("login");
}

export function useOtherTabs(queryClient: QueryClient) {
  useEffect(() => {
    if (!tabs) return;
    const onMessage = ({ data }: MessageEvent) => {
      if (data === "logout") leave(queryClient);
      else if (data === "login" && authState.get()) finishLogin(queryClient);
    };
    tabs.addEventListener("message", onMessage);
    return () => tabs.removeEventListener("message", onMessage);
  }, [queryClient]);
}
