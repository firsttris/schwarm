import { useQueryClient } from "@tanstack/react-query";
import { Outlet } from "@tanstack/react-router";
import { useLoginReason, useLoginRequired, useMaindata, useVersion } from "@/api/queries";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { addDialogStore } from "@/lib/add-dialog";
import { confirmStore } from "@/lib/confirm";
import { lazyNamed, WhenUsed } from "@/lib/lazy";
import { manageStore } from "@/lib/manage";
import { quickSearchStore, useQuickSearchKeys } from "@/lib/quick-search";
import { useSyncedSettings } from "@/lib/synced-settings";
import { systemStore, useOtherTabs } from "@/lib/system";
import { ThemeSync } from "@/lib/theme";
import { DropZone } from "./add-torrent/drop-zone";
import { AppSidebar } from "./app-sidebar";
import { BrowserStatus } from "./browser-status";
import { OfflineBanner } from "./connection";
import { LoginScreen } from "./login-screen";
import { PhoneNav } from "./phone-nav";
import { StoppedScreen } from "./stopped-screen";

// Loaded on first use (docs: code splitting)
const AddTorrentDialog = lazyNamed(() => import("./add-torrent/add-torrent-dialog"), "AddTorrentDialog");
const CategoriesDialog = lazyNamed(() => import("./categories-dialog"), "CategoriesDialog");
const ConfirmDialog = lazyNamed(() => import("./confirm-dialog"), "ConfirmDialog");
const CreatorDialog = lazyNamed(() => import("./creator-dialog"), "CreatorDialog");
const QuickSearch = lazyNamed(() => import("./quick-search"), "QuickSearch");
const ShutdownDialog = lazyNamed(() => import("./shutdown-dialog"), "ShutdownDialog");

/** Closes a dialog that could not be loaded. */
const close =
  <T extends { open: boolean }>(store: { set: (next: (prev: T) => T) => void }) =>
  () =>
    store.set((s) => ({ ...s, open: false }));

/**
 * The frame of every page. qBittorrent answers 403 when it wants a login (it does not
 * when the client is whitelisted or on localhost with auth bypass), so the login screen
 * only appears after such an answer.
 */
export function AppShell() {
  const queryClient = useQueryClient();
  const login = useLoginReason();
  const { stopped } = systemStore.use();
  useOtherTabs(queryClient);
  if (stopped) {
    return (
      <>
        <ThemeSync />
        <StoppedScreen />
      </>
    );
  }
  return (
    <>
      <ThemeSync />
      {/* A session that ended by itself leaves the app as it is under the login: what was typed stays */}
      {(!login || login === "expired") && <Shell />}
      {login && <LoginScreen />}
      <Toaster />
    </>
  );
}

function Shell() {
  const addOpen = addDialogStore.use().open;
  const manageOpen = manageStore.use().open;
  const confirmOpen = confirmStore.use().open;
  const quickOpen = quickSearchStore.use().open;
  const system = systemStore.use();
  const loginRequired = useLoginRequired();
  useQuickSearchKeys(!loginRequired);
  const version = useVersion();
  // Start polling once qBittorrent has answered without asking for a login
  useMaindata(!loginRequired && version.isSuccess);

  useSyncedSettings(!loginRequired && version.isSuccess);

  return (
    <TooltipProvider delayDuration={400}>
      <SidebarProvider className="min-h-svh">
        <AppSidebar />
        <SidebarInset className="min-w-0 pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0">
          <OfflineBanner />
          <Outlet />
        </SidebarInset>
        <PhoneNav />
      </SidebarProvider>
      <WhenUsed active={addOpen} onClose={close(addDialogStore)}>
        <AddTorrentDialog />
      </WhenUsed>
      <WhenUsed active={manageOpen} onClose={close(manageStore)}>
        <CategoriesDialog />
      </WhenUsed>
      <WhenUsed active={system.creator} onClose={() => systemStore.set((s) => ({ ...s, creator: false }))}>
        <CreatorDialog />
      </WhenUsed>
      <WhenUsed active={system.shutdown} onClose={() => systemStore.set((s) => ({ ...s, shutdown: false }))}>
        <ShutdownDialog />
      </WhenUsed>
      <WhenUsed active={confirmOpen} onClose={close(confirmStore)}>
        <ConfirmDialog />
      </WhenUsed>
      <WhenUsed active={quickOpen} onClose={close(quickSearchStore)}>
        <QuickSearch />
      </WhenUsed>
      <BrowserStatus />
      <DropZone />
    </TooltipProvider>
  );
}
