---
description: The specification of Schwarm, a web UI served by qBittorrent itself - constraints from its file serving, release, stack, design rules and data handling.
---

# Schwarm – specification

The brief for Schwarm: a web UI for qBittorrent in the shadcn/ui style, calmer than the stock WebUI
and VueTorrent. Every feature of the qBittorrent WebUI stays reachable, the rare ones one level
deeper. Read it fully before starting a milestone.

## How it runs

- A **static single-page app** that qBittorrent serves as its **"alternative WebUI"** (Options →
  WebUI → "Use alternative WebUI", or the preferences `alternative_webui_enabled` /
  `alternative_webui_path`). No backend of our own.
- It talks to the **qBittorrent WebUI API v2** on the same origin (`/api/v2/...`), with qBittorrent's
  login (`auth/login`, cookie `QBT_SID_<port>`, `SID` before 5.2). No login screen if qBittorrent
  bypasses auth for the client (localhost or a whitelisted subnet).
- Reference: qBittorrent **5.3.0** (WebAPI 2.16.2). Clone `qbittorrent/qBittorrent` at tag
  `release-5.3.0` into the scratchpad and read the sources instead of guessing:
  - API: `src/webui/api/*controller.cpp` (every `…Action`), `src/webui/api/serialize/*`
  - What the stock WebUI does: `src/webui/www/private/` (`index.html`, `scripts/*.js`, `views/*.html`)
  - How files are served: `src/webui/webapplication.cpp`

### Constraints from qBittorrent's file serving (`webapplication.cpp`)

- The release folder must contain **`public/`** with `index.html` and all assets. qBittorrent serves
  `<root>/private/<path>` after login and falls back to `<root>/public/<path>`, so a public-only
  build is enough.
- **No symlinks** inside the folder (qBittorrent refuses to serve them).
- **No SPA fallback**: an unknown path is an error (500). Use **hash history** in TanStack Router
  (`/#/torrents`) and relative asset paths (Vite `base: './'`).
- Text files (`text/plain` and below, which includes HTML, JS, CSS) go through qBittorrent's
  translator, which replaces `QBT_TR(…)QBT_TR[CONTEXT=…]`. The build output must never contain
  `QBT_TR(` (the build checks it).
- Caching: JS and CSS for 12 h, everything else `no-store`. Hashed file names (Vite default) make
  updates load at once.
- No CSP is sent for an alternative WebUI, but load nothing from other origins anyway: fonts are
  bundled (`@fontsource-variable/geist`, `@fontsource-variable/geist-mono`).

### Release

- A tag `vX.Y.Z` builds `schwarm-vX.Y.Z.zip` with `schwarm/public/…` and `schwarm/version.txt` and
  attaches it to the GitHub release (shared workflows in `firsttris/workflows`: `bump-version.yml`,
  `github-release.yml`).
- Install = unpack the folder where qBittorrent can read it and set the alternative WebUI path to it.
  The README explains this, including other Docker images (put it under `/config/schwarm`).
- The same tag publishes a Docker mod for `linuxserver/qbittorrent` (`docker/`): `tristanteu/schwarm`
  on Docker Hub and `ghcr.io/firsttris/schwarm` (shared `docker-release.yml`, secret `DOCKER_PAT`).
  Its init script sets `[WebUI] AlternativeUIEnabled` and `RootFolder=/schwarm` before qBittorrent
  starts; the CI starts it on the real image (`docker/test-mod.sh`).

## Stack

`firsttris/workflows` → `tech-stack.md`, here:

- React, TanStack Router (hash history, file-based routes), Query, Table and Virtual (the torrent
  list can have thousands of rows).
- Tailwind CSS 4, shadcn/ui components **in the repo** (`shadcn` CLI; Radix,
  `class-variance-authority`), icons from `lucide-react`.
- Charts: uPlot with a small wrapper that reads the colours from the CSS variables.
- Paraglide JS for German and English (`messages/de.json`, `messages/en.json`): German first, the
  language follows the browser and is switchable in the settings.
- PWA: installable, offline shell, also when a reverse proxy answers 502 (the data needs the server
  anyway).
- Bun, Vite, Biome, TypeScript strict, Vitest, Playwright (`bun --bun playwright test`).

## Design

Follow the mockup: claude.ai artifact <https://claude.ai/artifact/DPwC4irUVMArNCA7E1Fg3Z>, page
**"shadcn"** (page "Entwurf 1" is discarded). Its screens are in [`docs/mockup/`](mockup/README.md)
as `.dc.html` files; read them for layout, spacing and copy. The **Funktionsliste** artboard became
[`features.md`](features.md).

The user explicitly does not want generated "AI design":

- **Real shadcn tokens** (the default `neutral` theme for Tailwind 4): `--background`,
  `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`,
  `--muted-foreground`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1…5`,
  `--sidebar-*`, radius `0.625rem`. Light, dark and "system" (default).
- **Neutral primary** (near-black in light, near-white in dark). No brand blue, gradients, glows,
  coloured icon tiles or emoji.
- Colour only where it means something: `--destructive` for errors and delete, green for "VPN
  connected / tracker working", chart colours in charts. Status in the list is an icon plus a word,
  not a coloured pill.
- shadcn patterns as in their examples:
  - **sidebar** (`variant="inset"`) with groups and `SidebarMenuBadge` counters, header with
    `SidebarTrigger` and breadcrumb
  - **data table** with checkboxes, sortable headers, dashed faceted filter buttons, "View" column
    menu, footer ("2 of 10 row(s) selected") without pages
  - panel next to the list for details, **Dialog** for adding, **ContextMenu** and **DropdownMenu**
    for actions
  - **Tabs**, **Switch**, **Checkbox**, **RadioGroup**, **Badge**, **Progress**, **Command** for the
    `/` quick search
- Font Geist, numbers with `tabular-nums`, Geist Mono only for paths, hashes and IPs.
- Plain, friendly German instead of qBittorrent jargon ("Weitergeben bis Ratio 2,0" instead of
  "Share ratio limit"); the original term can go into a tooltip.
- Phone: list instead of table, bottom tab bar (Torrents, Suche, RSS, Einstellungen), details full
  screen, long press for the action menu. Touch targets at least 44 px.

## Data

- Live updates through **`sync/maindata?rid=…`** (incremental), polled every 1–2 s while the tab is
  visible, slower when hidden. Keep the merged state in the TanStack Query cache; never refetch the
  whole list.
- Details (`torrents/properties`, `files`, `trackers`, `webseeds`, `sync/torrentPeers`,
  `torrents/pieceStates`) are polled only while the details are open.
- Actions are `POST` with form data; update optimistically where safe (start/stop, category, tags),
  the next `maindata` corrects it.
- One typed client (`src/api/`) with Zod schemas at the boundary, so the UI never sees raw JSON.
  Field names and meanings come from the qBittorrent sources, not from memory.
- External IP and connection state come from `sync/maindata` → `server_state`
  (`last_external_address_v4`, `connection_status`, `dht_nodes`, `free_space_on_disk`). The VPN card
  shows them; it does not talk to gluetun.

## Milestones

One pull request each, with tests and screenshots (desktop and `@phone`, light and dark).

1. **Base and torrent list**
   - Setup: Bun, Vite, TypeScript, Biome, Tailwind 4, shadcn, Paraglide, Vitest, Playwright, CI
     (`.github/workflows/ci.yml`: typecheck, lint, test, build, e2e), release workflow with the ZIP,
     README (English) from the template in `firsttris/workflows`.
   - **Mock qBittorrent API** under `dev/` for development and E2E tests, with the mockup's torrents
     and `sync/maindata` deltas.
   - Login screen (only on a 403), app shell with sidebar (status filters, categories, tags, trackers,
     areas), header (speeds, "Hinzufügen"), light/dark/system.
   - Torrent table as in the mockup: selection, sorting, filter field, faceted filters, column menu,
     virtualised rows, footer; row menu and full context menu (see `features.md`).
   - Details with four tabs (Übersicht with chart, Dateien with priorities, Peers, Tracker incl. web
     seeds).
   - "Torrent hinzufügen" dialog (links, files, drag & drop anywhere, category, path, start,
     sequential, "Weitere Optionen").
   - Phone layout for list and details.
2. **Categories, tags, limits, queue**: management dialog, limits per torrent, queue actions, speed
   menu with alternative limits and schedule, set location, rename (single and multi-file).
3. **Search**: search page, plugin management in the settings.
4. **RSS**: feeds, articles, auto-downloader rules with a live preview of matching articles
   (`rss/matchingArticles`), import/export.
5. **Settings**: the simple sections of the mockup, plus "Alle Optionen": a searchable list of every
   preference, generated from a table that covers all fields of `app/preferences`. Network interface
   and port show a note when they are managed from outside.
6. **The rest**: statistics, log, torrent creator, cookies, about, logout.

## Deployment on the author's server

Not part of the repository's work: the author's qBittorrent runs in Podman behind gluetun (VPN).
After a release, the ZIP is unpacked to `/home/tristan/docker/qbittorrent/schwarm` (`/config/schwarm`
in the container) and set as the alternative WebUI path. Do not try to reach that server from the
build.
