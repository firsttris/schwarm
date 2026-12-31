---
description: >-
  What Schwarm can do: torrent list, details, adding torrents, categories and speed limits, search, RSS auto-downloader and every qBittorrent setting.
---

# Features

Everything qBittorrent's WebUI can do, the common things first. Where each one is compared with the
stock WebUI: [feature map](features.md).

## Torrent list

One scrolling table, also with thousands of torrents.

- **Columns**: 38 to choose from in "View"; the sorting is remembered.
- **Filters** in the sidebar: status, categories (with subcategories), tags, trackers.
- **Filter field**: name, save path or info hash, `-word` to exclude, also as a regular expression.
  Plus filter buttons for status and category.
- **Right-click a category, tag or tracker** to start, stop or remove all its torrents, edit the
  category (folders, how long to share) or remove a tracker everywhere.
- **Actions** (context menu, row menu, toolbar): start, stop, force start, category, tags, set
  location, rename, queue, automatic management, sequential download, first and last pieces first,
  super seeding, recheck, reannounce, copy (name, hashes, magnet link, path), export .torrent, remove
  with or without files.
- **Limits** for speed, ratio and seeding time; with several torrents, only what you edit changes.
- **Queue**: move up and down from the menu, or drag rows while sorted by queue position.
- **Quick search** (`/` or Ctrl+K): jump to a torrent, page or category, or run an action such as the
  slow mode or stopping everything.
- **Tab title**: shows the speed while something is transferring.
- **Finished downloads**: switch on a browser notification under "Interface" in the settings (needs
  HTTPS).

| Key | Does |
|---|---|
| Arrows, Shift, Ctrl | select |
| Space | start or stop |
| Del | remove |
| F2 | rename |
| Enter | details |

## Details

On the desktop they open next to the list and stay open while you go through your torrents.

- **Overview**: speed chart of the last minutes, key figures, pieces bar, and while loading how many
  peers have each piece; the rest is folded.
- **Files**: tree with priorities (skip, normal, high, maximum) and a filter. Rename one or many at
  once (search and replace, regular expressions, numbering) with a preview. Download finished files
  straight into the browser.
- **Comment**: add or change it under "All details".
- **Peers**: client, country, flags, progress, speed; add, copy, ban.
- **Trackers**: status, tier, seeds and peers, messages; add, edit, remove, reannounce. DHT, PeX,
  LSD and HTTP sources (web seeds).

## Adding torrents

- **Magnet links, URLs and .torrent files**, several at once, or dropped anywhere on the page.
- **See what you add**: once the metadata is there, size and file list; choose the files before the
  download starts, or save a magnet link as .torrent.
- **Magnet links from the browser**: "Set up" under "In the browser" in the interface settings
  (needs HTTPS).
- **Folders on the server** are suggested in every path field, with the free space.
- **Category and folder** up front. "More options" has tags, name, incomplete folder, management,
  content layout, stop condition, queue position, skip hash check and limits, preset from
  qBittorrent's settings.

## Organising and speed

- **Categories and tags** in one dialog: create, delete, remove the unused ones, subcategories. A
  category can have its own folder, folder for unfinished files and sharing limits.
- **Speed menu** in the header: slow mode (alternative limits) with one click, normal and slow
  limits, a schedule for the slow mode.
- **Start all, stop all, pause everything**: menu behind the app name.

## Everywhere

- **On the phone**: list with search and sorting, full-screen details, long press for actions,
  selecting several torrents, slow mode from the speeds, bottom tab bar.
- **Old figures are marked**: a banner while qBittorrent does not answer; it recovers by itself.
- **Light, dark or system**; German and English (follows the browser).
- **Login** only when qBittorrent asks for it (not on whitelisted networks).
- **As an app**: "Add to home screen" or "Install". Over HTTPS (e.g. behind a reverse proxy) it also
  starts when qBittorrent can't be reached.

## Search

- **Search plugins of qBittorrent**: one field and a category; results sorted by seeds, filtered by
  source, seeds and size. "Download" opens the add dialog.
- **Sources**: all enabled plugins or your choice, kept in the browser.
- **Plugins** (settings): enable, update, add by URL, remove.

## RSS

- **Feeds and articles** in three columns: folders, unread counts, mark as read, refresh, rename,
  change the URL, a refresh interval per feed. "Download" opens the add dialog.
- **Auto-downloader** with a live preview: every recent article shows whether the rule takes it and
  why not ("missing: desktop", "excluded: arm64"). Episode filter, each episode only once, category,
  folder, tags, pause afterwards; clone, import, export.
- **"Make a rule from it"** on an article suggests a rule from its title.

## Settings

- **Common options in plain words**: folders (also per category), speed limits in MB/s with
  alternative limits and schedule, seeding limits and queue, connection, RSS.
- **All 242 options** in one list, searchable by German or English name or key.
- **Changes are collected** and saved together, or discarded.
- **Behind a VPN** (e.g. `tun0` in a VPN container) network and port are locked against accidents.
- **API key** for programs such as Sonarr: generate, copy, replace, delete. A test email for the mail
  notification.
- **Schwarm's own settings** (columns, density, default category) are the same on all your devices.

## Everything else

- **Statistics**: overall speed, all-time and session figures, disk and tracker queues.
- **Log** of qBittorrent, filtered by kind and text, and the blocked peers.
- **Create torrents** from files on the server (trackers, web seeds, piece size) and download the
  `.torrent`.
- **Cookies** for private trackers and feeds, **about** with all versions, **log out**, **quit
  qBittorrent**.
