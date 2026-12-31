---
description: >-
  Short answers about Schwarm: Docker, supported qBittorrent versions, login, VPN containers, how it compares and where to report a bug.
---

# FAQ

## Is there a modern web UI for qBittorrent?
Yes: Schwarm replaces the stock web UI as qBittorrent's *alternative WebUI*; nothing else to
install.

## Does Schwarm work with qBittorrent in Docker?
Yes. With `linuxserver/qbittorrent` add `DOCKER_MODS=tristanteu/schwarm:latest` to the environment
([Docker mod](install.md#docker-mod-for-linuxserverqbittorrent)). With other images, unpack into the
config volume (`/config/schwarm`) and set that path as the alternative WebUI.

## Which qBittorrent version do I need?
5.0 or newer; 4.x uses older API names for start and stop.

With 5.0 to 5.2, Schwarm hides what they cannot do yet, e.g. downloading files in the browser (5.3)
or choosing files before the start (5.2). It is built against 5.3 (WebUI API 2.16) and tested against
a simulation of 5.0 and 5.3, not every release.

## Does it need its own server or login?
No. qBittorrent serves the files and does the login; on whitelisted networks there is none.

## Does it work behind a VPN container such as gluetun?
Yes. If qBittorrent is bound to a VPN interface (e.g. `tun0`), Schwarm locks the network and port
settings so they are not changed by accident.

## How does it compare to the alternatives?

| | What it is | Where Schwarm differs |
|---|---|---|
| [qBittorrent WebUI](https://github.com/qbittorrent/qBittorrent) | the built-in web UI, mirrors the desktop app | fewer things on screen at once, phone layout, plain words |
| [VueTorrent](https://github.com/VueTorrent/VueTorrent) | popular alternative WebUI with many options | calmer, neutral look in the shadcn/ui style, desktop table with keyboard |

## Where do I report a bug?
In the [issues on GitHub](https://github.com/firsttris/schwarm/issues/new). Please name your
qBittorrent version, the browser and what you did.
