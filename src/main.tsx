import "./styles.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { createHashHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createQueryClient } from "./api/queries";
import { Problem } from "./components/problem";
import { takeLinkFromAddress } from "./lib/magnet-links";
import { watchEdits } from "./lib/update";
import { getLocale } from "./paraglide/runtime.js";
import { routeTree } from "./routeTree.gen";

const queryClient = createQueryClient();

// A magnet link the browser opens with Schwarm
takeLinkFromAddress();
watchEdits();

// Hash history: qBittorrent has no SPA fallback, so the path must stay "/" (docs/spec.md)
const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultPreload: false,
  scrollRestoration: true,
  defaultErrorComponent: ({ error, reset }) => (
    <Problem
      error={error}
      onRetry={() => {
        reset();
        void router.invalidate();
      }}
    />
  ),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

document.documentElement.lang = getLocale();

// The offline shell (sw/service-worker.js); browsers allow it only over HTTPS or on localhost
if (import.meta.env.PROD && "serviceWorker" in navigator && window.isSecureContext) {
  void navigator.serviceWorker.register("./sw.js").catch(() => undefined);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
