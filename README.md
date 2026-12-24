<div align="center">

<h1>A calm web UI for qBittorrent.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-list-dark.png">
  <img src="docs/screenshots/desktop-list-light.png" alt="Schwarm, a modern web UI for qBittorrent: torrent list with sidebar filters, progress, speed and ratio" width="900">
</picture>

**A modern alternative WebUI for qBittorrent, for the desktop and the phone.**

Manage your torrents in a clear list with filters, details, a context menu and drag & drop, with every feature of
the qBittorrent WebUI within reach. Static files that qBittorrent serves itself: no server, no container, nothing
else to run.

[![CI](https://github.com/firsttris/schwarm/actions/workflows/ci.yml/badge.svg)](https://github.com/firsttris/schwarm/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/firsttris/schwarm?logo=github&label=release)](https://github.com/firsttris/schwarm/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-firsttris.github.io%2Fschwarm-4f46e5?logo=zensical&logoColor=white)](https://firsttris.github.io/schwarm/)
[![qBittorrent 5.x](https://img.shields.io/badge/qBittorrent-5.x-2f67ba)](https://www.qbittorrent.org)

[Why?](#why-schwarm) •
[Features](#features) •
[Quick start](#quick-start) •
[FAQ](#faq) •
[Documentation](https://firsttris.github.io/schwarm/) •
[Development](#development)

🖼️ **[Tour in pictures](https://firsttris.github.io/schwarm/screenshots.html)**: list, details, adding, search, RSS and settings, on the desktop and the phone

🤖 **Let an agent set it up**: give Claude Code or another coding agent this repository and SSH access to the server qBittorrent runs on, see [Quick start](#quick-start)

<sub>Deutsch: Schwarm ist eine ruhige, moderne Weboberfläche für qBittorrent, für Desktop und Handy, als statische Dateien, die qBittorrent selbst ausliefert. Die Oberfläche gibt es auf Deutsch und Englisch, die [Dokumentation](https://firsttris.github.io/schwarm/) auf Englisch.</sub>

</div>

> [!NOTE]
> **qBittorrent 5.x:** Schwarm is built against qBittorrent 5.3 (WebUI API 2.16); with 5.0 to 5.2 it
> hides what they cannot do yet. qBittorrent 4.x uses older API names for start and stop and is not supported.

## Why Schwarm?

**Everything qBittorrent can do, the common things first.** 🐝

qBittorrent's own web UI shows everything at once, VueTorrent is colourful and dense. Schwarm keeps
every feature of the qBittorrent WebUI within reach, but puts the common ones first and the rare ones
one level deeper.

**For whom?** Everyone who runs qBittorrent on a server, a NAS or in Docker and uses it from the
browser, on the desktop or the phone. It runs wherever qBittorrent runs: Linux, Windows, macOS, a
NAS, Docker (`linuxserver/qbittorrent`), behind a VPN container such as gluetun.

- **Calm by design**: neutral colours, plain words instead of jargon ("Download in order" instead of
  "Sequential download"), colour only where it means something (errors, connection state)
- **Fast with thousands of torrents**: virtualised list, incremental updates from qBittorrent,
  nothing reloaded that did not change
- **Made for the phone too**: search, sorting, full-screen details, long press for actions, several
  torrents at once, bottom tab bar
- **Nothing to run**: a folder of static files that qBittorrent serves as its alternative WebUI

## Features

In short per area; the details are on the linked page of the [documentation](https://firsttris.github.io/schwarm/).

| Area | What Schwarm does |
|---|---|
| 📋 [Torrent list](https://firsttris.github.io/schwarm/guide.html#torrent-list) | Data table with 38 columns to choose from; filters for status, categories, tags and trackers, a filter field for name, path or hash (also as a regular expression); every action in the context menu, row menu and toolbar; queue by drag and drop; quick search with `/`; keyboard shortcuts; a notification when a download has finished |
| 🔎 [Details](https://firsttris.github.io/schwarm/guide.html#details) | Speed chart, key figures and pieces bar; file tree with priorities, renaming many files at once with a preview, downloading finished files into the browser; peers and trackers |
| ➕ [Adding torrents](https://firsttris.github.io/schwarm/guide.html#adding-torrents) | Magnet links, URLs and .torrent files, several at once or dropped anywhere; size and file list before the download starts; folders on the server as suggestions with their free space |
| ⚙️ [Organising and speed](https://firsttris.github.io/schwarm/guide.html#organising-and-speed) | Categories and tags in one dialog; slow mode with one click, limits and a schedule; start all, stop all |
| 🔍 [Search](https://firsttris.github.io/schwarm/guide.html#search) | Through qBittorrent's search plugins, with filters for source, seeds and size; choose the plugins; enable, update, add and remove plugins |
| 📰 [RSS](https://firsttris.github.io/schwarm/guide.html#rss) | Feeds and articles in three columns; [auto-downloader](#rss-rules-with-a-live-preview) with a live preview; "Make a rule from it" on any article |
| 🛠️ [Settings](https://firsttris.github.io/schwarm/guide.html#settings) | The common options in plain words; all 240 options of qBittorrent in one searchable list; API key for programs such as Sonarr; changes collected and saved together; network and port locked behind a VPN |
| 📱 [Everywhere](https://firsttris.github.io/schwarm/guide.html#everywhere) | Phone layout, light, dark or system, German and English, [installable as an app](https://firsttris.github.io/schwarm/install.html#as-an-app) |
| 🧰 [Everything else](https://firsttris.github.io/schwarm/guide.html#everything-else) | Statistics, qBittorrent's log and the blocked peers, creating torrents from files on the server, cookies, about, log out and quit qBittorrent |

Also: login only when qBittorrent asks for it (not on whitelisted networks), only display settings
(theme, language, columns) kept in the browser, nothing loaded from other origins (fonts and icons are
bundled); every qBittorrent feature and its place in Schwarm in the [feature map](https://firsttris.github.io/schwarm/features.html).

### RSS rules with a live preview

The auto-downloader shows for every recent article whether the rule takes it, and why not
("missing: desktop", "excluded: arm64"), while you type. Episode filter, each episode only once,
category, folder, tags, pause afterwards; clone, import and export. "Make a rule from it" on any
article suggests a rule from its title ([RSS](https://firsttris.github.io/schwarm/guide.html#rss)).

## Screenshots

<table>
  <tr>
    <td colspan="2"><a href="docs/screenshots/desktop-details-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-details-dark.png"><img src="docs/screenshots/desktop-details-light.png" alt="Torrent details with speed chart, key figures and pieces bar"></picture></a><br><sub><b>Details</b>: speed chart, key figures and pieces bar, the rest folded</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/desktop-menu-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-menu-dark.png"><img src="docs/screenshots/desktop-menu-light.png" alt="Context menu for two selected torrents with the advanced options"></picture></a><br><sub><b>Context menu</b>: every action for the selected torrents</sub></td>
    <td width="50%"><a href="docs/screenshots/desktop-add-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-add-dark.png"><img src="docs/screenshots/desktop-add-light.png" alt="Add torrent dialog with magnet link, category and folder"></picture></a><br><sub><b>Add a torrent</b>: magnet link, category and folder</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/desktop-rules-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-rules-dark.png"><img src="docs/screenshots/desktop-rules-light.png" alt="RSS auto-downloader rule with the live preview of which articles it takes"></picture></a><br><sub><b>RSS rules</b>: which articles a rule takes, and why not</sub></td>
    <td width="50%"><a href="docs/screenshots/desktop-settings-all-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop-settings-all-dark.png"><img src="docs/screenshots/desktop-settings-all-light.png" alt="All options of qBittorrent, searched for port"></picture></a><br><sub><b>All options</b>: every qBittorrent setting, searchable</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/phone-list-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-list-dark.png"><img src="docs/screenshots/phone-list-light.png" alt="Torrent list on a phone with status tabs and bottom navigation" width="320"></picture></a><br><sub><b>On the phone</b>: list with status tabs and bottom navigation</sub></td>
    <td width="50%"><a href="docs/screenshots/phone-details-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/phone-details-dark.png"><img src="docs/screenshots/phone-details-light.png" alt="Torrent details on a phone" width="320"></picture></a><br><sub><b>Details on the phone</b>: full screen</sub></td>
  </tr>
</table>

## Schwarm and the alternatives

Schwarm is made for people who want a tidy, modern qBittorrent UI that works on the phone too.

| | What it is | Where Schwarm differs |
|---|---|---|
| [qBittorrent WebUI](https://github.com/qbittorrent/qBittorrent) | The built-in web UI, mirrors the desktop app | Fewer things on screen at once, phone layout, plain words |
| [VueTorrent](https://github.com/VueTorrent/VueTorrent) | Popular alternative WebUI with many options | Calmer, neutral look in the shadcn/ui style, desktop table with keyboard |

## Quick start

Schwarm is a folder of static files (`schwarm/` with `public/` inside) that qBittorrent serves as its
alternative WebUI. You need qBittorrent 5.x with the Web UI turned on.

Pick the way that suits your qBittorrent:

- **Docker (`linuxserver/qbittorrent`):** add `DOCKER_MODS=tristanteu/schwarm:latest` to the
  container's environment and recreate it; the [Docker mod](docker/README.md) sets Schwarm up and
  updates it with every start. The image is also at `ghcr.io/firsttris/schwarm`.
- **By hand:** download `schwarm-vX.Y.Z.zip` from the [latest release](https://github.com/firsttris/schwarm/releases/latest),
  unpack it where qBittorrent can read it, then **Options → Web UI → Use alternative WebUI** with the
  path to the `schwarm` folder. See [By hand](https://firsttris.github.io/schwarm/install.html#by-hand).
- **Other Docker images** (e.g. `hotio/qbittorrent`): unpack into the config volume, e.g.
  `/config/schwarm`, and set that path as the alternative WebUI:

  ```bash
  cd /path/to/qbittorrent/config && curl -L -o schwarm.zip \
    "$(curl -s https://api.github.com/repos/firsttris/schwarm/releases/latest | grep -o 'https://[^"]*schwarm-v[^"]*\.zip')" \
    && unzip -o schwarm.zip && rm schwarm.zip
  ```

- **From an agent:** give Claude Code or another coding agent this repository and SSH access to the server
  qBittorrent runs on and say: "Set up Schwarm as the alternative WebUI of my qBittorrent, following the
  [install guide](https://firsttris.github.io/schwarm/install.html)."

Then reload the web UI and log in as before: Schwarm uses qBittorrent's own login. To go back, take
the Docker mod line out again or untick "Use alternative WebUI". On the phone, add it to the home
screen ([As an app](https://firsttris.github.io/schwarm/install.html#as-an-app)).

> [!IMPORTANT]
> The alternative WebUI path is the `schwarm` folder that **contains** `public/`, not `public/`
> itself. Behind HTTPS (e.g. a reverse proxy) Schwarm also starts as an app when qBittorrent can't
> be reached.

## FAQ

<details>
<summary><b>What does Schwarm cost?</b></summary>

Nothing: it is open source (AGPL) and needs nothing besides qBittorrent.
</details>

<details>
<summary><b>Is there a modern web UI for qBittorrent?</b></summary>

Yes: Schwarm replaces the stock web UI as qBittorrent's "alternative WebUI". It talks to the same
WebUI API, so nothing else needs to be installed.
</details>

<details>
<summary><b>Does Schwarm work with qBittorrent in Docker?</b></summary>

Yes. With `linuxserver/qbittorrent` add `DOCKER_MODS=tristanteu/schwarm:latest` to the environment
([Docker mod](docker/README.md)). With other images put the unpacked folder into the config volume
(`/config/schwarm`) and set that path as the alternative WebUI.
</details>

<details>
<summary><b>Which qBittorrent version do I need?</b></summary>

It is built against qBittorrent 5.3 (WebUI API 2.16). With 5.0 to 5.2 it hides what they cannot do yet,
for example downloading files in the browser (5.3) or choosing files before the start (5.2). 4.x uses older API names for start and stop.
</details>

<details>
<summary><b>Does it need its own server or login?</b></summary>

No. qBittorrent serves the files and does the login. Schwarm asks for a login only when qBittorrent
does (not on whitelisted networks).
</details>

<details>
<summary><b>Does it work behind a VPN container such as gluetun?</b></summary>

Yes. If qBittorrent is bound to a VPN interface (e.g. `tun0`), Schwarm locks the network and port
settings so they are not changed by accident.
</details>

## Documentation

Everything in detail, with search: **https://firsttris.github.io/schwarm/**. To start,
[Install](https://firsttris.github.io/schwarm/install.html) and the
[Features](https://firsttris.github.io/schwarm/guide.html); all pictures in
[Screenshots](https://firsttris.github.io/schwarm/screenshots.html), questions in the
[FAQ](https://firsttris.github.io/schwarm/faq.html).

## Development

[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.sh)
[![React](https://img.shields.io/badge/React-149eca?logo=react&logoColor=white)](https://react.dev)
[![TanStack](https://img.shields.io/badge/TanStack-Router%20%7C%20Query%20%7C%20Table-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-shadcn%2Fui-06b6d4?logo=tailwindcss&logoColor=white)](https://ui.shadcn.com)

Requirements: [Bun](https://bun.sh) 1.4.

```bash
git clone https://github.com/firsttris/schwarm && cd schwarm
bun install
bun run dev   # Vite on http://localhost:5173 with a mock qBittorrent (dev/mock-server.ts)
```

`MOCK_AUTH=1 bun run dev` asks for a login (admin / adminadmin). The checks are
`bun run typecheck && bun run lint && bun run test && bun run build && bun run e2e`; stack, releases and
the documentation site are in [Development](https://firsttris.github.io/schwarm/development.html),
the constraints from qBittorrent in the [specification](https://firsttris.github.io/schwarm/spec.html).

| Folder | What it holds |
|---|---|
| `src/api` | Typed client for the qBittorrent WebUI API, Zod schemas, maindata merge, queries |
| `src/lib` | Filters, formatting, file tree, rename, limits, stores, the table of every qBittorrent setting |
| `src/components/ui` | shadcn/ui components (Radix) |
| `src/routes` | The screens, file-based routes with hash history |
| `dev` | Mock qBittorrent with the sample data of the design mockup |
| `e2e` | Playwright tests, desktop and phone, against the mock |
| `docker` | The Docker mod for `linuxserver/qbittorrent` |

## Contributing

Issues and pull requests are welcome. For a bug, please name your qBittorrent version, the browser
and what you did. Please run the checks above before opening a pull request.

---

<div align="center">

⭐ **Like Schwarm?** A [star on GitHub](https://github.com/firsttris/schwarm) helps others find it.

[Report a bug](https://github.com/firsttris/schwarm/issues/new) &nbsp;·&nbsp; [Request a feature](https://github.com/firsttris/schwarm/issues/new) &nbsp;·&nbsp; [Documentation](https://firsttris.github.io/schwarm/)

More open-source apps for your own server: **[Spielstand](https://github.com/firsttris/spielstand)** (game save sync), **[Windfenster](https://github.com/firsttris/windfenster)** (wind forecast), **[Haben](https://github.com/Speicherstadt/haben)** (bookkeeping)

<sub>License: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Schwarm is not affiliated with the qBittorrent project.</sub>

</div>
